import type {
  AskQuestionResult,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
import type { Deferred } from '@/lib/__tests__/chatStreamTestDoubles'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import {
  createChatApi,
  createChatTestStore,
  createDeferred,
  createScriptedChatStream,
  seedLoadedConversation,
  stubChatStreamFetch,
  conversationFixture,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type {
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiConversationDocument,
  MedaskDoctorsApiMessage,
} from '@/types/medaskDoctors'

/** A persisted message as returned by the HTTP adapter. */
interface MessageFixtureOptions {
  readonly id: string
  readonly content: string
}
function message(options: MessageFixtureOptions): MedaskDoctorsApiMessage {
  return {
    ...options,
    conversation_id: 'A',
    role: 'assistant',
    status: 'completed',
    request_id: 'req',
    lattice_message_id: null,
    lattice_conversation_id: null,
    model_name: null,
    tokens_in: null,
    tokens_out: null,
    latency_ms: null,
    error_code: null,
    error_message: null,
  }
}
/** A completed upload belonging to the current sign-in. */
function documentFixture(): MedaskDoctorsApiConversationDocument {
  return {
    id: 'doc-1',
    conversation_id: 'A',
    document_name: 'paper.pdf',
    document_type: 'pdf',
    document_size_in_mb: 1,
    document_size_in_bytes: 3,
    created_at: null,
    updated_at: null,
  }
}
afterEach((): void => {
  vi.unstubAllGlobals()
})
const COMPLETED: string =
  'event: control\ndata: {"type":"completed","data":{"response":"Hello"}}\n\n'
describe('chat admission and history publication', (): void => {
  it('A3 A4 keeps partial and just-settled answers from stale loads, accepts the next refresh', async (): Promise<void> => {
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
    api.conversations.get = async (): Promise<MedaskDoctorsApiConversation> =>
      conversationFixture({ conversationId: 'A', title: 'Renamed' })
    api.conversations.listMessages = async (): Promise<
      MedaskDoctorsApiMessage[]
    > => [message({ id: 'server-empty', content: '' })]
    await store.loadConversation({ conversationId: 'A' })
    expect(store.messages[store.messages.length - 1]?.content).toBe('partial')
    expect(store.activeConversationTitle).toBe('Renamed')
    const history: Deferred<MedaskDoctorsApiMessage[]> =
      createDeferred<MedaskDoctorsApiMessage[]>()
    api.conversations.listMessages = (): Promise<MedaskDoctorsApiMessage[]> =>
      history.promise
    const refresh: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    stream.sendFrame({ frame: COMPLETED })
    stream.end()
    await asking
    history.resolve([message({ id: 'stale', content: 'old' })])
    await refresh
    expect(store.messages[store.messages.length - 1]?.content).toBe('Hello')
    expect(store.messages[store.messages.length - 1]?.id).not.toBe('stale')
    api.conversations.listMessages = async (): Promise<
      MedaskDoctorsApiMessage[]
    > => [message({ id: 'server-new', content: 'Saved' })]
    await store.loadConversation({ conversationId: 'A' })
    expect(store.messages[store.messages.length - 1]?.id).toBe('server-new')
  })
  it('A7 A8 rejects before first load without consuming attachments or losing server history', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const history: Deferred<MedaskDoctorsApiConversation> =
      createDeferred<MedaskDoctorsApiConversation>()
    api.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      history.promise
    api.conversations.listMessages = async (): Promise<
      MedaskDoctorsApiMessage[]
    > => [
      message({ id: 'one', content: 'one' }),
      message({ id: 'two', content: 'two' }),
    ]
    let renames: number = 0
    api.conversations.rename = async (options: {
      conversationId: string
      title: string
    }): Promise<MedaskDoctorsApiConversation> => {
      renames += 1
      return conversationFixture(options)
    }
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map(),
      })
    store.selectConversation({ conversationId: 'A' })
    const loading: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    store.attachConversationDocument({ conversationDocumentId: 'doc-1' })
    expect(
      await store.askQuestion({ conversationId: 'A', question: 'Q' }),
    ).toEqual({ kind: 'rejected', reason: 'historyNotLoaded' })
    expect(store.pendingAttachmentIds).toEqual(['doc-1'])
    expect(recording.requests).toEqual([])
    history.resolve(
      conversationFixture({ conversationId: 'A', title: 'Asthma plan' }),
    )
    await loading
    expect(
      store.messages.map((entry: ReadonlyDoctorsMessage): string => entry.id),
    ).toEqual(['one', 'two'])
    expect(store.activeConversationTitle).toBe('Asthma plan')
    expect(renames).toBe(0)
  })
  it('A9 records a failed first load and admits after retry', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    api.conversations.get = async (): Promise<never> => {
      throw new Error('load failed')
    }
    await expect(
      store.loadConversation({ conversationId: 'A' }),
    ).rejects.toThrow('load failed')
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'A' }),
    ).toBe(false)
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'A' }),
    ).toBe(true)
  })
  it('A10 A11 rejects busy follow-ups immediately and admits only one question during upload', async (): Promise<void> => {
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
      file: new File(['pdf'], 'paper.pdf'),
      attachToComposer: true,
    })
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['A', [stream]]]),
      })
    const first: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'one',
    })
    expect(
      await store.askQuestion({ conversationId: 'A', question: 'two' }),
    ).toEqual({ kind: 'rejected', reason: 'turnInProgress' })
    expect(recording.requests).toEqual([])
    upload.resolve(documentFixture())
    await uploading
    await flushPromises()
    expect(recording.requests).toHaveLength(1)
    expect(recording.requests[0]?.body).toMatchObject({
      content: 'one',
      conversation_document_ids: ['doc-1'],
    })
    expect(store.pendingAttachmentIds).toEqual([])
    const nextUpload: Deferred<MedaskDoctorsApiConversationDocument> =
      createDeferred<MedaskDoctorsApiConversationDocument>()
    api.conversationDocuments.upload =
      (): Promise<MedaskDoctorsApiConversationDocument> => nextUpload.promise
    const nextUploading: Promise<void> = store.uploadConversationDocument({
      conversationId: 'A',
      file: new File(['pdf'], 'next.pdf'),
      attachToComposer: true,
    })
    expect(
      await store.askQuestion({ conversationId: 'A', question: 'follow-up' }),
    ).toEqual({ kind: 'rejected', reason: 'turnInProgress' })
    nextUpload.resolve(documentFixture())
    await nextUploading
    stream.sendFrame({ frame: COMPLETED })
    stream.end()
    await first
    expect(recording.requests).toHaveLength(1)
    expect(store.pendingAttachmentIds).toEqual(['doc-1'])
    expect(recording.requests[0]?.signal.aborted).toBe(false)
  })
  it.each([
    { id: 'A17', manual: false },
    { id: 'A18', manual: true },
  ])(
    '$id keeps the held first question tied to C during a delayed load',
    async (options: { id: string; manual: boolean }): Promise<void> => {
      const api: ReturnType<typeof createChatApi> = createChatApi()
      const { store }: ReturnType<typeof createChatTestStore> =
        createChatTestStore({ api })
      await store.createConversationFromQuestion({ question: 'Q' })
      const history: Deferred<MedaskDoctorsApiConversation> =
        createDeferred<MedaskDoctorsApiConversation>()
      api.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
        history.promise
      store.selectConversation({ conversationId: 'C' })
      const loading: Promise<void> = store.loadConversation({
        conversationId: 'C',
      })
      if (options.manual) {
        expect(
          await store.askQuestion({ conversationId: 'C', question: 'manual' }),
        ).toEqual({ kind: 'rejected', reason: 'historyNotLoaded' })
      } else store.beginNewChatLifecycle()
      const stream: ReturnType<typeof createScriptedChatStream> =
        createScriptedChatStream()
      const recording: ReturnType<typeof stubChatStreamFetch> =
        stubChatStreamFetch({
          scriptedChatStreamsByConversationId: new Map([['C', [stream]]]),
        })
      history.resolve(conversationFixture({ conversationId: 'C' }))
      await loading
      await flushPromises()
      expect(recording.requests).toHaveLength(1)
      expect(recording.requests[0]?.body.content).toBe('Q')
      if (!options.manual) {
        expect(store.activeConversationId).toBe(null)
        expect(store.messages).toEqual([])
      }
      stream.end()
      store.resetForSignOut()
    },
  )
  it('A12 rejects an empty question without sending', async (): Promise<void> => {
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api: createChatApi() })
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map(),
      })
    expect(
      await store.askQuestion({ conversationId: 'A', question: '   ' }),
    ).toEqual({ kind: 'rejected', reason: 'emptyQuestion' })
    expect(recording.requests).toEqual([])
  })
  it('A13 A14 backfills only the asking conversation with a known empty title', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({
      api,
      store,
      conversationId: 'A',
      title: null,
    })
    await seedLoadedConversation({
      api,
      store,
      conversationId: 'B',
      title: 'Existing',
    })
    store.selectConversation({ conversationId: 'B' })
    const renames: string[] = []
    api.conversations.rename = async (options: {
      conversationId: string
      title: string
    }): Promise<MedaskDoctorsApiConversation> => {
      renames.push(options.conversationId)
      return conversationFixture(options)
    }
    vi.stubGlobal(
      'fetch',
      async (): Promise<Response> => new Response(COMPLETED),
    )
    await store.askQuestion({ conversationId: 'A', question: 'Derived title' })
    await store.askQuestion({ conversationId: 'B', question: 'Other title' })
    expect(renames).toEqual(['A'])
    expect(store.activeConversationTitle).toBe('Existing')
    store.selectConversation({ conversationId: 'A' })
    expect(store.activeConversationTitle).toBe('Derived title')
  })
})
