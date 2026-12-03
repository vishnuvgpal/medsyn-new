import type {
  AskQuestionResult,
  DoctorsConversationSummary,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
import type {
  Deferred,
  RecordedChatRequest,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { CreateConversationResult } from '@/stores/medaskDoctorsChat'
import { watch } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import {
  createChatApi,
  createChatTestStore,
  createDeferred,
  createScriptedChatStream,
  stubChatStreamFetch,
  seedLoadedConversation,
  conversationFixture,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type {
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiConversationDocument,
  MedaskDoctorsApiCreatedConversation,
} from '@/types/medaskDoctors'

/** Current sign-in upload returned by the HTTP boundary. */
function documentFixture(id: string): MedaskDoctorsApiConversationDocument {
  return {
    id,
    conversation_id: 'A',
    document_name: 'paper.pdf',
    document_type: 'pdf',
    document_size_in_mb: 1,
    document_size_in_bytes: 3,
    created_at: null,
    updated_at: null,
  }
}
const FILE: File = new File(['pdf'], 'paper.pdf')
const COMPLETED: string =
  'event: control\ndata: {"type":"completed","data":{"response":"Answer"}}\n\n'
afterEach((): void => {
  vi.unstubAllGlobals()
})
describe('chat sign-in generation and close', (): void => {
  it('A22 cancels a reserved question on delete without consuming the later upload', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    const upload: Deferred<MedaskDoctorsApiConversationDocument> =
      createDeferred<MedaskDoctorsApiConversationDocument>()
    api.conversationDocuments.upload =
      (): Promise<MedaskDoctorsApiConversationDocument> => upload.promise
    const uploading: Promise<void> = store.uploadConversationDocument({
      conversationId: 'A',
      file: FILE,
      attachToComposer: true,
    })
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map(),
      })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    await store.deleteConversation({ conversationId: 'A' })
    upload.resolve(documentFixture('doc-1'))
    await uploading
    expect(await asking).toEqual({ kind: 'cancelled' })
    expect(recording.requests).toEqual([])
    expect(store.pendingAttachmentIds).toEqual(['doc-1'])
  })
  it('A20 cancels only the deleted conversation while B completes', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    await seedLoadedConversation({ api, store, conversationId: 'B' })
    const alpha: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const beta: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([
          ['A', [alpha]],
          ['B', [beta]],
        ]),
      })
    const first: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'alpha',
    })
    const second: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'B',
      question: 'beta',
    })
    await flushPromises()
    api.conversations.remove = async (): Promise<void> => {
      expect(recording.requests[0]?.signal.aborted).toBe(true)
      expect(recording.requests[1]?.signal.aborted).toBe(false)
    }
    await store.deleteConversation({ conversationId: 'A' })
    beta.sendFrame({ frame: COMPLETED })
    beta.end()
    expect(await first).toEqual({ kind: 'settled', outcome: 'interrupted' })
    expect(await second).toEqual({ kind: 'settled', outcome: 'completed' })
    expect(
      store.conversations.some(
        (conversation: DoctorsConversationSummary): boolean =>
          conversation.id === 'A',
      ),
    ).toBe(false)
    store.selectConversation({ conversationId: 'B' })
    expect(store.messages[store.messages.length - 1]?.content).toBe('Answer')
    expect(recording.requests[1]?.signal.aborted).toBe(false)
  })
  it('A23 A24 never revives deleted conversations from late history and sidebar loads', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const history: Deferred<MedaskDoctorsApiConversation> =
      createDeferred<MedaskDoctorsApiConversation>()
    const list: Deferred<MedaskDoctorsApiConversation[]> =
      createDeferred<MedaskDoctorsApiConversation[]>()
    api.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      history.promise
    api.conversations.list = (): Promise<MedaskDoctorsApiConversation[]> =>
      list.promise
    const loading: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    const sidebar: Promise<void> = store.loadSidebar()
    await store.deleteConversation({ conversationId: 'A' })
    history.resolve(conversationFixture({ conversationId: 'A' }))
    list.resolve([conversationFixture({ conversationId: 'A' })])
    await Promise.all([loading, sidebar])
    expect(store.conversations).toEqual([])
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'A' }),
    ).toBe(false)
  })
  it('A26 A116 cancels live and completed-open responses and clears doctor data but keeps preferences', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    await seedLoadedConversation({ api, store, conversationId: 'B' })
    await store.loadSidebar()
    const alpha: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const beta: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([
          ['A', [alpha]],
          ['B', [beta]],
        ]),
      })
    const first: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    const second: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'B',
      question: 'Q',
    })
    await flushPromises()
    alpha.sendFrame({ frame: COMPLETED })
    await flushPromises()
    store.selectConversation({ conversationId: 'A' })
    const completedMessages: readonly ReadonlyDoctorsMessage[] = store.messages
    store.selectConversation({ conversationId: 'B' })
    store.setAgentSpeedMode('thinking')
    store.attachConversationDocument({ conversationDocumentId: 'pending' })
    await store.hydrateStarterPrompts([
      { id: 'p', title: 'Prompt', icon: 'info', prompt: 'Q' },
    ])
    store.beginUploadHandoff({
      conversationId: 'B',
      chatAccessTicket: store.captureChatAccessTicket()!,
    })
    const panelWasOpen: boolean = store.isDocumentsPanelOpen
    store.resetForSignOut()
    expect(
      recording.requests.every(
        (request: RecordedChatRequest): boolean => request.signal.aborted,
      ),
    ).toBe(true)
    expect(await first).toEqual({ kind: 'settled', outcome: 'completed' })
    expect(await second).toEqual({ kind: 'settled', outcome: 'interrupted' })
    expect(completedMessages[completedMessages.length - 1]?.status).toBe(
      'completed',
    )
    expect(store.messages).toEqual([])
    expect(store.conversations).toEqual([])
    expect(store.conversationDocuments).toEqual([])
    expect(store.pendingAttachmentIds).toEqual([])
    expect(store.starterPrompts).toEqual([])
    expect(store.usage).toBe(null)
    expect(store.sidebarSummary).toBe(null)
    expect(store.uploadHandoff).toBe(null)
    expect(store.activeConversationId).toBe(null)
    expect(store.agentSpeedMode).toBe('thinking')
    expect(store.isDocumentsPanelOpen).toBe(panelWasOpen)
  })
  it('A27 cancels a reservation and drops a late upload on sign-out', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    const upload: Deferred<MedaskDoctorsApiConversationDocument> =
      createDeferred<MedaskDoctorsApiConversationDocument>()
    api.conversationDocuments.upload =
      (): Promise<MedaskDoctorsApiConversationDocument> => upload.promise
    const uploading: Promise<void> = store.uploadConversationDocument({
      conversationId: 'A',
      file: FILE,
      attachToComposer: true,
    })
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map(),
      })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    store.resetForSignOut()
    upload.resolve(documentFixture('old'))
    await uploading
    expect(await asking).toEqual({ kind: 'cancelled' })
    expect(recording.requests).toEqual([])
    expect(store.pendingAttachmentIds).toEqual([])
    expect(store.conversationDocuments).toEqual([])
  })
  it('A29 publishes nothing from creation started before sign-out', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const create: Deferred<MedaskDoctorsApiCreatedConversation> =
      createDeferred<MedaskDoctorsApiCreatedConversation>()
    api.conversations.create =
      (): Promise<MedaskDoctorsApiCreatedConversation> => create.promise
    const creating: Promise<CreateConversationResult> =
      store.createConversationFromQuestion({ question: 'Q' })
    store.resetForSignOut()
    create.resolve({
      conversation_id: 'C',
      lattice_conversation_id: null,
      title: 'Q',
      created_at: null,
    })
    expect(await creating).toEqual({
      kind: 'rejected',
      reason: 'chatAccessClosed',
    })
    expect(store.conversations).toEqual([])
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'C' }),
    ).toBe(false)
  })
  it('A106 A107 rejects every joined creator on sign-out during sidebar refresh', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const create: Deferred<MedaskDoctorsApiCreatedConversation> =
      createDeferred<MedaskDoctorsApiCreatedConversation>()
    let creates: number = 0
    api.conversations.create =
      (): Promise<MedaskDoctorsApiCreatedConversation> => {
        creates += 1
        return create.promise
      }
    const list: Deferred<MedaskDoctorsApiConversation[]> =
      createDeferred<MedaskDoctorsApiConversation[]>()
    api.conversations.list = (): Promise<MedaskDoctorsApiConversation[]> =>
      list.promise
    const question: Promise<CreateConversationResult> =
      store.createConversationFromQuestion({ question: 'Q' })
    const upload: Promise<CreateConversationResult> =
      store.createConversationForUpload()
    create.resolve({
      conversation_id: 'C',
      lattice_conversation_id: null,
      title: 'Q',
      created_at: null,
    })
    await flushPromises()
    store.resetForSignOut()
    list.resolve([])
    expect(await question).toEqual({
      kind: 'rejected',
      reason: 'chatAccessClosed',
    })
    expect(await upload).toEqual({
      kind: 'rejected',
      reason: 'chatAccessClosed',
    })
    expect(creates).toBe(1)
    expect(store.conversations).toEqual([])
    store.openChatAccess()
    await store.createConversationForUpload()
    expect(creates).toBe(2)
  })
  it('A108 does not restore a created conversation deleted during sidebar refresh', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const list: Deferred<MedaskDoctorsApiConversation[]> =
      createDeferred<MedaskDoctorsApiConversation[]>()
    api.conversations.list = (): Promise<MedaskDoctorsApiConversation[]> =>
      list.promise
    const creating: Promise<CreateConversationResult> =
      store.createConversationFromQuestion({ question: 'Q' })
    await flushPromises()
    await store.deleteConversation({ conversationId: 'C' })
    list.resolve([])
    await creating
    expect(store.conversations).toEqual([])
  })
  it('A109 keeps the new doctor upload count, ignores old progress and waits only for new uploads', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const oldUpload: Deferred<MedaskDoctorsApiConversationDocument> =
      createDeferred<MedaskDoctorsApiConversationDocument>()
    let oldProgress: ((percent: number) => void) | undefined
    api.conversationDocuments.upload = (options: {
      conversationId: string
      file: File
      onProgress?: (percent: number) => void
    }): Promise<MedaskDoctorsApiConversationDocument> => {
      oldProgress = options.onProgress
      return oldUpload.promise
    }
    const oldUploading: Promise<void> = store.uploadConversationDocument({
      conversationId: 'A',
      file: FILE,
      attachToComposer: true,
    })
    store.resetForSignOut()
    store.openChatAccess()
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    const newUpload: Deferred<MedaskDoctorsApiConversationDocument> =
      createDeferred<MedaskDoctorsApiConversationDocument>()
    api.conversationDocuments.upload =
      (): Promise<MedaskDoctorsApiConversationDocument> => newUpload.promise
    const newUploading: Promise<void> = store.uploadConversationDocument({
      conversationId: 'A',
      file: FILE,
      attachToComposer: true,
    })
    const before: string = JSON.stringify(store.conversationDocuments)
    oldProgress?.(99)
    expect(JSON.stringify(store.conversationDocuments)).toBe(before)
    oldUpload.resolve(documentFixture('doc-old'))
    await oldUploading
    expect(store.uploadingDocumentCount).toBe(1)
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
    expect(recording.requests).toEqual([])
    newUpload.resolve(documentFixture('doc-new'))
    await newUploading
    await flushPromises()
    expect(recording.requests[0]?.body.conversation_document_ids).toEqual([
      'doc-new',
    ])
    expect(store.uploadingDocumentCount).toBe(0)
    stream.end()
    await asking
  })
  it('A110 never waits for an unsettled previous-doctor upload', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    api.conversationDocuments.upload =
      (): Promise<MedaskDoctorsApiConversationDocument> =>
        new Promise((): void => undefined)
    void store.uploadConversationDocument({
      conversationId: 'A',
      file: FILE,
      attachToComposer: true,
    })
    store.resetForSignOut()
    store.openChatAccess()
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
    expect(recording.requests).toHaveLength(1)
    stream.end()
    await asking
  })
  it('A111 leaves a new doctor loading flag alone when an old load settles', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const history: Deferred<MedaskDoctorsApiConversation> =
      createDeferred<MedaskDoctorsApiConversation>()
    api.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      history.promise
    const loading: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    store.resetForSignOut()
    store.openChatAccess()
    const list: Deferred<MedaskDoctorsApiConversation[]> =
      createDeferred<MedaskDoctorsApiConversation[]>()
    api.conversations.list = (): Promise<MedaskDoctorsApiConversation[]> =>
      list.promise
    const sidebar: Promise<void> = store.loadSidebar()
    history.resolve(conversationFixture({ conversationId: 'A' }))
    await loading
    expect(store.isLoading).toBe(true)
    list.resolve([])
    await sidebar
    expect(store.isLoading).toBe(false)
  })
  it('A114 hides a live conversation and settles interrupted while DELETE is pending', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    store.selectConversation({ conversationId: 'A' })
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    stubChatStreamFetch({
      scriptedChatStreamsByConversationId: new Map([['A', [stream]]]),
    })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    await flushPromises()
    stream.sendFrame({
      frame: 'event: delta\ndata: {"type":"delta","text":"partial"}\n\n',
    })
    await flushPromises()
    // Capture published replacements synchronously, before close hides the transcript.
    const published: Array<{ content: string; status: string | undefined }> = []
    const stop: ReturnType<typeof watch> = watch(
      (): readonly ReadonlyDoctorsMessage[] => store.messages,
      (messages: readonly ReadonlyDoctorsMessage[]): void => {
        const assistant: ReadonlyDoctorsMessage | undefined =
          messages[messages.length - 1]
        if (assistant)
          published.push({
            content: assistant.content,
            status: assistant.status,
          })
      },
      { flush: 'sync' },
    )
    const messages: readonly ReadonlyDoctorsMessage[] = store.messages
    const remove: Deferred<void> = createDeferred<void>()
    api.conversations.remove = (): Promise<void> => remove.promise
    const deleting: Promise<void> = store.deleteConversation({
      conversationId: 'A',
    })
    expect(store.messages).toEqual([])
    expect(store.activeConversationTitle).toBe(null)
    expect(store.isActiveConversationAwaitingAnswer).toBe(false)
    expect(messages[messages.length - 1]?.content).toBe('partial')
    expect(published).toContainEqual({
      content: 'partial',
      status: 'interrupted',
    })
    const beforeLate: { content: string; status: string | undefined }[] = [
      ...published,
    ]
    stream.sendFrame({ frame: COMPLETED })
    expect(await asking).toEqual({ kind: 'settled', outcome: 'interrupted' })
    expect(published).toEqual(beforeLate)
    stop()
    store.openChatAccess()
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'A' }),
    ).toBe(false)
    remove.resolve()
    await deleting
  })
  it('A114 A115 hides closed messages and releases completed-open responses on delete', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    store.selectConversation({ conversationId: 'A' })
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
    stream.sendFrame({ frame: COMPLETED })
    await flushPromises()
    const messages: readonly ReadonlyDoctorsMessage[] = store.messages
    const remove: Deferred<void> = createDeferred<void>()
    api.conversations.remove = (): Promise<void> => remove.promise
    const deleting: Promise<void> = store.deleteConversation({
      conversationId: 'A',
    })
    expect(store.messages).toEqual([])
    expect(store.activeConversationTitle).toBe(null)
    expect(store.isActiveConversationAwaitingAnswer).toBe(false)
    expect(recording.requests[0]?.signal.aborted).toBe(true)
    expect(await asking).toEqual({ kind: 'settled', outcome: 'completed' })
    expect(messages[messages.length - 1]?.status).toBe('completed')
    remove.resolve()
    await deleting
  })
})
