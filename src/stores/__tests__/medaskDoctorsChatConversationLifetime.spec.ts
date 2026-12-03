import type {
  AskQuestionResult,
  DoctorsConversationSummary,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
import type { Deferred } from '@/lib/__tests__/chatStreamTestDoubles'
import type { CreateConversationResult } from '@/stores/medaskDoctorsChat'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import {
  createChatApi as api,
  createChatTestStore,
  conversationFixture,
  createDeferred,
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsApiConversation } from '@/types/medaskDoctors'

/** Construct a real store with the explicitly injected adapter, initially closed. */
function storeWith(
  adapter: MedaskDoctorsChatApi,
): ReturnType<typeof useMedaskDoctorsChatStore> {
  return createChatTestStore({ api: adapter, openAccess: false }).store
}
/** Build one server conversation for this lifetime journey. */
function conversation(id: string): MedaskDoctorsApiConversation {
  return conversationFixture({ conversationId: id })
}
async function drain(): Promise<void> {
  for (let index: number = 0; index < 20; index += 1) await Promise.resolve()
}
describe('conversation lifetime', (): void => {
  it('stops pagination before starting another page after sign-out', async (): Promise<void> => {
    const adapter: MedaskDoctorsChatApi = api()
    let resolvePage:
      ((value: MedaskDoctorsApiConversation[]) => void) | undefined
    let pages: number = 0
    adapter.conversations.list = async (): Promise<
      MedaskDoctorsApiConversation[]
    > => {
      pages += 1
      if (pages > 1) return []
      return new Promise(
        (
          resolve: (
            value:
              | MedaskDoctorsApiConversation[]
              | PromiseLike<MedaskDoctorsApiConversation[]>,
          ) => void,
        ): void => {
          resolvePage = resolve
        },
      )
    }
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      storeWith(adapter)
    store.openChatAccess()
    const loading: Promise<void> = store.loadSidebar()
    store.resetForSignOut()
    store.openChatAccess()
    resolvePage!(
      Array.from(
        { length: 50 },
        (_: unknown, index: number): MedaskDoctorsApiConversation =>
          conversation(String(index)),
      ),
    )
    await loading
    expect(pages).toBe(1)
    expect(store.conversations).toEqual([])
  })
  afterEach((): void => {
    vi.unstubAllGlobals()
  })
  it('A1 A2 A6 keeps two real turns isolated across synchronous selections', async (): Promise<void> => {
    const store: ReturnType<typeof storeWith> = storeWith(api())
    store.openChatAccess()
    await store.loadConversation({ conversationId: 'A' })
    await store.loadConversation({ conversationId: 'B' })
    const bodies: Map<
      string,
      ReadableStreamDefaultController<Uint8Array>
    > = new Map()
    const signals: AbortSignal[] = []
    vi.stubGlobal(
      'fetch',
      async (url: string, init: RequestInit): Promise<Response> => {
        signals.push(init.signal!)
        return new Response(
          new ReadableStream({
            start(
              controller: ReadableStreamDefaultController<Uint8Array>,
            ): void {
              bodies.set(url, controller)
            },
          }),
        )
      },
    )
    store.selectConversation({ conversationId: 'A' })
    const first: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'one',
    })
    expect(
      await store.askQuestion({ conversationId: 'A', question: 'duplicate' }),
    ).toEqual({ kind: 'rejected', reason: 'turnInProgress' })
    await drain()
    bodies
      .get('/conversations/A/chat/stream')!
      .enqueue(
        new TextEncoder().encode(
          'event: delta\ndata: {"type":"delta","text":"Hel"}\n\n',
        ),
      )
    await drain()
    store.selectConversation({ conversationId: 'B' })
    const second: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'B',
      question: 'two',
    })
    await drain()
    expect(
      store.messages.map(
        (message: ReadonlyDoctorsMessage): string => message.content,
      ),
    ).toEqual(['two', ''])
    bodies
      .get('/conversations/A/chat/stream')!
      .enqueue(
        new TextEncoder().encode(
          'event: delta\ndata: {"type":"delta","text":"lo"}\n\n',
        ),
      )
    await drain()
    expect(
      store.messages.map(
        (message: ReadonlyDoctorsMessage): string => message.content,
      ),
    ).toEqual(['two', ''])
    const bBody: ReadableStreamDefaultController<Uint8Array> = bodies.get(
      '/conversations/B/chat/stream',
    )!
    bBody.enqueue(
      new TextEncoder().encode(
        'event: control\ndata: {"type":"completed","data":{"response":"Beta"}}\n\n',
      ),
    )
    bBody.close()
    await second
    expect(
      store.messages.map(
        (message: ReadonlyDoctorsMessage): string => message.content,
      ),
    ).toEqual(['two', 'Beta'])
    expect(store.messages[1]?.status).toBe('completed')
    store.selectConversation({ conversationId: 'A' })
    expect(
      store.messages.map(
        (message: ReadonlyDoctorsMessage): string => message.content,
      ),
    ).toEqual(['one', 'Hello'])
    expect(store.messages[1]?.status).toBe('streaming')
    store.selectConversation({ conversationId: 'B' })
    const aBody: ReadableStreamDefaultController<Uint8Array> = bodies.get(
      '/conversations/A/chat/stream',
    )!
    aBody.enqueue(
      new TextEncoder().encode(
        'event: control\ndata: {"type":"completed","data":{"response":"Hello"}}\n\nevent: control\ndata: {"type":"done"}\n\n',
      ),
    )
    aBody.close()
    await first
    expect(
      store.messages.map(
        (message: ReadonlyDoctorsMessage): string => message.content,
      ),
    ).toEqual(['two', 'Beta'])
    store.selectConversation({ conversationId: 'A' })
    expect(
      store.messages.map(
        (message: ReadonlyDoctorsMessage): string => message.content,
      ),
    ).toEqual(['one', 'Hello'])
    expect(store.messages[1]?.status).toBe('completed')
    expect([...bodies.keys()]).toEqual([
      '/conversations/A/chat/stream',
      '/conversations/B/chat/stream',
    ])
    expect(signals).toHaveLength(2)
    expect(
      signals.every((signal: AbortSignal): boolean => !signal.aborted),
    ).toBe(true)
  })
  it('A103 A104 starts no client or fetch work while access is closed, including after sign-out', async (): Promise<void> => {
    const adapter: MedaskDoctorsChatApi = api()
    const calls: string[] = []
    // Record every adapter operation, not just GET. No spying on the real client.
    for (const [groupName, group] of Object.entries(adapter)) {
      for (const methodName of Object.keys(group)) {
        const methods: Record<string, (...args: unknown[]) => unknown> = group
        const original: (...args: unknown[]) => unknown = methods[methodName]!
        methods[methodName] = (...args: unknown[]): unknown => {
          calls.push(`${groupName}.${methodName}`)
          return original(...args)
        }
      }
    }
    vi.stubGlobal('fetch', async (): Promise<Response> => {
      calls.push('fetch')
      throw new Error('Forbidden fetch')
    })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      storeWith(adapter)
    /** Exercise each closed entry point and prove it cannot create a transcript or work. */
    async function assertClosed(conversationId: string): Promise<void> {
      const before: string[] = [...calls]
      store.selectConversation({ conversationId })
      await store.loadSidebar()
      await store.loadConversation({ conversationId })
      await store.loadConversationDocuments({ conversationId })
      expect(
        await store.askQuestion({ conversationId, question: 'Q' }),
      ).toEqual({ kind: 'rejected', reason: 'chatAccessClosed' })
      expect(
        await store.createConversationFromQuestion({ question: 'Q' }),
      ).toEqual({ kind: 'rejected', reason: 'chatAccessClosed' })
      expect(await store.createConversationForUpload()).toEqual({
        kind: 'rejected',
        reason: 'chatAccessClosed',
      })
      await store.uploadConversationDocument({
        conversationId,
        file: new File(['pdf'], 'paper.pdf'),
        attachToComposer: true,
      })
      expect(store.chatAccess).toBe('closed')
      expect(store.activeConversationId).toBe(null)
      expect(store.messages).toEqual([])
      expect(store.conversations).toEqual([])
      expect(store.conversationDocuments).toEqual([])
      expect(store.uploadingDocumentCount).toBe(0)
      expect(store.awaitingAnswerConversationCount).toBe(0)
      expect(store.isConversationAcceptingQuestions({ conversationId })).toBe(
        false,
      )
      expect(calls).toEqual(before)
    }
    await assertClosed('A')
    expect(calls).toEqual([])
    store.openChatAccess()
    await store.loadConversation({ conversationId: 'A' })
    expect(calls).toContain('conversations.get')
    store.resetForSignOut()
    await assertClosed('B')
  })
  it('A20 A21 A25 closes before delete, rejects replacement sends and reopens on failure', async (): Promise<void> => {
    const adapter: ReturnType<typeof api> = api()
    const store: ReturnType<typeof storeWith> = storeWith(adapter)
    store.openChatAccess()
    await store.loadConversation({ conversationId: 'A' })
    store.selectConversation({ conversationId: 'A' })
    let signal: AbortSignal | null | undefined
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined
    vi.stubGlobal(
      'fetch',
      async (_url: string, init: RequestInit): Promise<Response> => {
        signal = init.signal
        return new Response(
          new ReadableStream({
            start(value: ReadableStreamDefaultController<Uint8Array>): void {
              controller = value
            },
          }),
        )
      },
    )
    const ask: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Q',
    })
    await drain()
    adapter.conversations.remove = async (): Promise<void> => {
      expect(signal?.aborted).toBe(true)
      throw new Error('boom')
    }
    const deleting: Promise<void> = store.deleteConversation({
      conversationId: 'A',
    })
    expect(
      await store.askQuestion({ conversationId: 'A', question: 'duplicate' }),
    ).toEqual({ kind: 'rejected', reason: 'transcriptClosed' })
    await expect(deleting).rejects.toThrow('boom')
    controller!.close()
    expect(await ask).toEqual({ kind: 'settled', outcome: 'interrupted' })
    await drain()
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'A' }),
    ).toBe(true)
  })
  it('A5 A112 ignores older loads and keeps a rename made during a load', async (): Promise<void> => {
    const adapter: ReturnType<typeof api> = api()
    const store: ReturnType<typeof storeWith> = storeWith(adapter)
    store.openChatAccess()
    const resolvers: Array<(value: MedaskDoctorsApiConversation) => void> = []
    adapter.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      new Promise(
        (
          resolve: (
            value:
              | MedaskDoctorsApiConversation
              | PromiseLike<MedaskDoctorsApiConversation>,
          ) => void,
        ): void => {
          resolvers.push(resolve)
        },
      )
    store.selectConversation({ conversationId: 'A' })
    const old: Promise<void> = store.loadConversation({ conversationId: 'A' })
    const latest: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    resolvers[1]!({ ...conversation('A'), title: 'New' })
    await latest
    resolvers[0]!({ ...conversation('A'), title: 'Old' })
    await old
    expect(store.activeConversationTitle).toBe('New')
    const refresh: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    await store.renameConversation({ conversationId: 'A', title: 'Chosen' })
    resolvers[2]!({ ...conversation('A'), title: null })
    await refresh
    expect(store.activeConversationTitle).toBe('Chosen')
    expect(store.conversations[0]?.title).toBe('Chosen')
  })
  it('A113 keeps a rename made during a null-title refresh and never backfills over it', async (): Promise<void> => {
    const adapter: MedaskDoctorsChatApi = api()
    adapter.conversations.get =
      async (): Promise<MedaskDoctorsApiConversation> => ({
        ...conversation('A'),
        title: null,
      })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      storeWith(adapter)
    store.openChatAccess()
    store.selectConversation({ conversationId: 'A' })
    await store.loadConversation({ conversationId: 'A' })
    const refresh: Deferred<MedaskDoctorsApiConversation> =
      createDeferred<MedaskDoctorsApiConversation>()
    adapter.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      refresh.promise
    const renames: Array<{ conversationId: string; title: string }> = []
    adapter.conversations.rename = async (
      options: Parameters<MedaskDoctorsChatApi['conversations']['rename']>[0],
    ): Promise<MedaskDoctorsApiConversation> => {
      renames.push(options)
      return { ...conversation('A'), title: options.title }
    }
    const loading: Promise<void> = store.loadConversation({
      conversationId: 'A',
    })
    await store.renameConversation({ conversationId: 'A', title: 'Chosen' })
    refresh.resolve({ ...conversation('A'), title: null })
    await loading
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['A', [stream]]]),
      })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'A',
      question: 'Follow-on question',
    })
    await drain()
    stream.end()
    await asking
    expect(recording.requests).toHaveLength(1)
    expect(renames).toEqual([{ conversationId: 'A', title: 'Chosen' }])
    expect(store.activeConversationTitle).toBe('Chosen')
    expect(store.conversations[0]?.title).toBe('Chosen')
  })
  it('A15 A16 A19 holds the first question with C across New chat and B loads', async (): Promise<void> => {
    const store: ReturnType<typeof storeWith> = storeWith(api())
    store.openChatAccess()
    let sends: number = 0
    vi.stubGlobal('fetch', async (): Promise<Response> => {
      sends += 1
      return new Response('event: control\ndata: {"type":"done"}\n\n')
    })
    const creation: CreateConversationResult =
      await store.createConversationFromQuestion({
        question: 'Q',
      })
    expect(creation.kind).toBe('created')
    expect(store.activeConversationId).toBe(null)
    store.beginNewChatLifecycle()
    await store.loadConversation({ conversationId: 'B' })
    expect(sends).toBe(0)
    await store.loadConversation({ conversationId: 'C' })
    await drain()
    await store.loadConversation({ conversationId: 'C' })
    expect(sends).toBe(1)
  })
  it('A105 drops an old load after access reopens for another doctor', async (): Promise<void> => {
    const adapter: ReturnType<typeof api> = api()
    const store: ReturnType<typeof storeWith> = storeWith(adapter)
    store.openChatAccess()
    let resolve: ((value: MedaskDoctorsApiConversation) => void) | undefined
    adapter.conversations.get = (
      id: string,
    ): Promise<MedaskDoctorsApiConversation> =>
      id === 'B'
        ? Promise.resolve(conversation('B'))
        : new Promise(
            (
              done: (
                value:
                  | MedaskDoctorsApiConversation
                  | PromiseLike<MedaskDoctorsApiConversation>,
              ) => void,
            ): void => {
              resolve = done
            },
          )
    const load: Promise<void> = store.loadConversation({ conversationId: 'A' })
    store.resetForSignOut()
    store.openChatAccess()
    store.selectConversation({ conversationId: 'B' })
    await store.loadConversation({ conversationId: 'B' })
    resolve!(conversation('A'))
    await load
    expect(
      store.conversations.map(
        (entry: DoctorsConversationSummary): string => entry.id,
      ),
    ).toEqual(['B'])
    expect(store.activeConversationId).toBe('B')
    expect(store.activeConversationTitle).toBe('B')
    expect(store.messages).toEqual([])
  })
})
