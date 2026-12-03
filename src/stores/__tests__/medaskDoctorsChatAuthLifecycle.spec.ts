import type {
  AskQuestionResult,
  DoctorsConversationSummary,
} from '@/types/medaskDoctors'
import type { Deferred } from '@/lib/__tests__/chatStreamTestDoubles'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import {
  createChatApi,
  createChatTestStore,
  createDeferred,
  createScriptedChatStream,
  seedLoadedConversation,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type {
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiConversationDocument,
} from '@/types/medaskDoctors'
import { conversationFixture } from '@/lib/__tests__/chatStreamTestDoubles'
import type { DoctorBootstrapResponse } from '@/types/medaskDoctors'
/** Minimal response through the real HTTP client's envelope decoder. */
function envelope(data: unknown): Response {
  return new Response(JSON.stringify({ data, errors: { msg: [], code: null } }))
}
/** Bootstrap for a signed-in doctor. */
function bootstrap(): DoctorBootstrapResponse {
  return {
    doctor: {
      id: 'doctor',
      email: 'doctor@example.com',
      full_name: 'Doctor',
      first_name: 'Doctor',
      country_code: 'IN',
      primary_specialty_code: 'cardiology',
      phone_number: '',
      years_in_practice_bucket: '',
      practice_setting: '',
      medical_registration_number: null,
      profile_completed: true,
      access_granted: true,
    },
    access_grant: null,
    sidebar_summary: {
      doctor_name: 'Doctor',
      specialty_label: '',
      location_label: '',
      initials: 'D',
    },
    usage: { used_percentage: 0, resets_at_label: '' },
    starter_prompts: [],
    next_route: '/welcome',
  }
}
afterEach((): void => {
  medaskDoctorsApiClient.clearTokens()
  vi.unstubAllGlobals()
})
describe('auth/chat lifetime through real HTTP client', (): void => {
  it('A30 A31 A119 resets before logout resolves and admits no work during logout', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['A', [stream]]]),
      })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    await flushPromises()
    const logout: Deferred<Response> = createDeferred<Response>()
    medaskDoctorsApiClient.storeTokens({
      access_token: 'test-token',
      refresh_token: 'test',
    })
    const requests: string[] = []
    vi.stubGlobal('fetch', (url: string): Promise<Response> => {
      requests.push(url)
      return logout.promise
    })
    const signingOut: Promise<void> = useMedaskDoctorsAuthStore().signOut()
    expect(recording.requests[0]?.signal.aborted).toBe(true)
    expect(store.conversations).toEqual([])
    expect(store.chatAccess).toBe('closed')
    expect(medaskDoctorsApiClient.hasTokens()).toBe(true)
    expect(
      await store.askQuestion({ conversationId: 'A', question: 'forbidden' }),
    ).toEqual({ kind: 'rejected', reason: 'chatAccessClosed' })
    expect(
      await store.createConversationFromQuestion({ question: 'forbidden' }),
    ).toEqual({ kind: 'rejected', reason: 'chatAccessClosed' })
    expect(requests).toHaveLength(1)
    logout.resolve(envelope(null))
    await signingOut
    await asking
    expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
  })
  it('A28 discards the first doctor delayed results after a second doctor signs in', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const list: Deferred<MedaskDoctorsApiConversation[]> =
      createDeferred<MedaskDoctorsApiConversation[]>()
    const history: Deferred<MedaskDoctorsApiConversation> =
      createDeferred<MedaskDoctorsApiConversation>()
    const documents: Deferred<MedaskDoctorsApiConversationDocument[]> =
      createDeferred<MedaskDoctorsApiConversationDocument[]>()
    const upload: Deferred<MedaskDoctorsApiConversationDocument> =
      createDeferred<MedaskDoctorsApiConversationDocument>()
    api.conversations.list = (): Promise<MedaskDoctorsApiConversation[]> =>
      list.promise
    api.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      history.promise
    api.conversationDocuments.list = (): Promise<
      MedaskDoctorsApiConversationDocument[]
    > => documents.promise
    api.conversationDocuments.upload =
      (): Promise<MedaskDoctorsApiConversationDocument> => upload.promise
    const oldSidebar: Promise<void> = store.loadSidebar()
    const oldHistory: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    const oldDocuments: Promise<void> = store.loadConversationDocuments({
      conversationId: 'A',
    })
    const oldUpload: Promise<void> = store.uploadConversationDocument({
      conversationId: 'A',
      file: new File(['pdf'], 'old.pdf'),
      attachToComposer: true,
    })
    vi.stubGlobal('fetch', async (url: string): Promise<Response> => {
      if (url.includes('login'))
        return envelope({ access_token: 'doctor-two', refresh_token: 'test' })
      return envelope(bootstrap())
    })
    const auth: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await auth.signOut()
    await auth.login({ email: 'second@example.com', password: 'password' })
    api.conversations.list = async (): Promise<
      MedaskDoctorsApiConversation[]
    > => [conversationFixture({ conversationId: 'B', title: 'Doctor two' })]
    api.doctorsMe.usage = async (): Promise<{
      used_percentage: number
      resets_at_label: string
    }> => ({
      used_percentage: 22,
      resets_at_label: 'new',
    })
    await store.loadSidebar()
    list.resolve([
      conversationFixture({ conversationId: 'A', title: 'Doctor one' }),
    ])
    history.resolve(
      conversationFixture({ conversationId: 'A', title: 'Doctor one' }),
    )
    const oldDocument: MedaskDoctorsApiConversationDocument = {
      id: 'old-doc',
      conversation_id: 'A',
      document_name: 'old.pdf',
      document_type: 'pdf',
      document_size_in_mb: 1,
      document_size_in_bytes: 3,
      created_at: null,
      updated_at: null,
    }
    documents.resolve([oldDocument])
    upload.resolve(oldDocument)
    await Promise.all([oldSidebar, oldHistory, oldDocuments, oldUpload])
    expect(
      store.conversations.map(
        (conversation: DoctorsConversationSummary): string => conversation.id,
      ),
    ).toEqual(['B'])
    expect(store.usage?.used_percentage).toBe(22)
    expect(store.conversationDocuments).toEqual([])
    expect(store.pendingAttachmentIds).toEqual([])
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'A' }),
    ).toBe(false)
    expect(JSON.stringify(store.$state)).not.toContain('Doctor one')
  })
  it('A117 opens chat only after successful login and registration', async (): Promise<void> => {
    medaskDoctorsApiClient.clearTokens()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({
        api: createChatApi(),
        openAccess: false,
      })
    const login: Deferred<Response> = createDeferred<Response>()
    vi.stubGlobal('fetch', async (url: string): Promise<Response> => {
      if (url.endsWith('/login')) return login.promise
      if (url.endsWith('/register'))
        return envelope({ access_token: 'registered', refresh_token: 'test' })
      return envelope(bootstrap())
    })
    const auth: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    const signingIn: Promise<void> = auth.login({
      email: 'doctor@example.com',
      password: 'password',
    })
    expect(store.chatAccess).toBe('closed')
    login.resolve(
      envelope({ access_token: 'logged-in', refresh_token: 'test' }),
    )
    await signingIn
    expect(store.chatAccess).toBe('open')
    store.resetForSignOut()
    await auth.register({ email: 'new@example.com', password: 'password' })
    expect(store.chatAccess).toBe('open')
  })
  it.each(['session', 'none', 'bootstrap failure'])(
    'A118 hydrates %s with correct chat access',
    async (mode: string): Promise<void> => {
      medaskDoctorsApiClient.clearTokens()
      const { store }: ReturnType<typeof createChatTestStore> =
        createChatTestStore({
          api: createChatApi(),
          openAccess: false,
        })
      vi.stubGlobal('fetch', async (url: string): Promise<Response> => {
        if (url.endsWith('/refresh'))
          return mode === 'none'
            ? new Response('', { status: 401 })
            : envelope({ access_token: 'hydrated', refresh_token: 'test' })
        if (mode === 'bootstrap failure') throw new Error('bootstrap failure')
        return envelope(bootstrap())
      })
      await useMedaskDoctorsAuthStore().hydrate()
      expect(store.chatAccess).toBe(mode === 'session' ? 'open' : 'closed')
    },
  )
})
