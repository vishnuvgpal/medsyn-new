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
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import type { AskQuestionResult } from '@/types/medaskDoctors'

/** Completed transport frame used by both live conversations. */
const COMPLETED: string =
  'event: control\ndata: {"type":"completed","data":{"response":"Answer"}}\n\n'
describe('awaiting-answer lookup and count', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals()
  })
  it('a.2 A8 A9 and a.3 A1 A2 reports idle or unknown conversations without creating work', async (): Promise<void> => {
    const api: MedaskDoctorsChatApi = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    expect(store.awaitingAnswerConversationCount).toBe(0)
    expect(
      store.isConversationAwaitingAnswer({ conversationId: 'unknown' }),
    ).toBe(false)
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'unknown' }),
    ).toBe(false)
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    await seedLoadedConversation({ api, store, conversationId: 'B' })
    expect(store.isConversationAwaitingAnswer({ conversationId: 'A' })).toBe(
      false,
    )
    expect(store.awaitingAnswerConversationCount).toBe(0)
  })
  it('a.2 A11 and a.3 A5 clears live-turn lookup and count on sign-out', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    stubChatStreamFetch({
      scriptedChatStreamsByConversationId: new Map([
        ['A', [createScriptedChatStream()]],
      ]),
    })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    await flushPromises()
    expect(store.awaitingAnswerConversationCount).toBe(1)
    store.resetForSignOut()
    expect(store.awaitingAnswerConversationCount).toBe(0)
    expect(store.isConversationAwaitingAnswer({ conversationId: 'A' })).toBe(
      false,
    )
    await asking
  })
  it('a.2 A10 and a.3 A4 counts a reservation before any POST', async (): Promise<void> => {
    const api: MedaskDoctorsChatApi = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    const upload: Deferred<never> = createDeferred<never>()
    api.conversationDocuments.upload = (): Promise<never> => upload.promise
    const uploading: Promise<void> = store.uploadConversationDocument({
      conversationId: 'A',
      file: new File(['pdf'], 'paper.pdf'),
      attachToComposer: true,
    })
    const fetchRecording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map(),
      })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    expect(store.isConversationAwaitingAnswer({ conversationId: 'A' })).toBe(
      true,
    )
    expect(store.awaitingAnswerConversationCount).toBe(1)
    expect(fetchRecording.requests).toEqual([])
    store.resetForSignOut()
    upload.reject(new Error('old upload'))
    await uploading
    expect(await asking).toEqual({ kind: 'cancelled' })
  })
  it('a.2 A11 and a.3 A3 A5 counts each live turn independently and clears on sign-out', async (): Promise<void> => {
    const api: MedaskDoctorsChatApi = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    await seedLoadedConversation({ api, store, conversationId: 'B' })
    const alpha: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const beta: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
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
    expect(store.awaitingAnswerConversationCount).toBe(2)
    await flushPromises()
    alpha.sendFrame({ frame: COMPLETED })
    await flushPromises()
    expect(store.awaitingAnswerConversationCount).toBe(1)
    beta.sendFrame({
      frame:
        'event: control\ndata: {"type":"error","code":"upstream_error","message":"Failed"}\n\n',
    })
    await flushPromises()
    expect(store.awaitingAnswerConversationCount).toBe(0)
    alpha.end()
    beta.end()
    await Promise.all([first, second])
    store.resetForSignOut()
    expect(store.awaitingAnswerConversationCount).toBe(0)
    expect(store.isConversationAwaitingAnswer({ conversationId: 'A' })).toBe(
      false,
    )
  })
})
