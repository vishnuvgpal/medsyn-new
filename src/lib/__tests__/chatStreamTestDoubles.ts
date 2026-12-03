import { createApp } from 'vue'
import type { App } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type { Pinia } from 'pinia'
import { vi } from 'vitest'
import { medaskDoctorsChatApiKey } from '@/api/medaskDoctorsChatApi'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import type {
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiMessage,
  MedaskDoctorsApiCreatedConversation,
  MedaskDoctorsApiConversationDocument,
  DoctorsUsageSnapshot,
  DoctorSidebarSummary,
} from '@/types/medaskDoctors'

/** Manually settled asynchronous boundary. */
export interface Deferred<T> {
  readonly promise: Promise<T>
  /** Complete the pending operation with its scripted result. */
  resolve(value: T): void
  /** Reject the pending operation with its scripted boundary failure. */
  reject(error: unknown): void
}
/** Create a manually settled promise for deterministic request ordering. */
export function createDeferred<T>(): Deferred<T> {
  let resolvePromise!: (value: T) => void
  let rejectPromise!: (error: unknown) => void
  const promise: Promise<T> = new Promise(
    (
      resolve: (value: T | PromiseLike<T>) => void,
      reject: (error: unknown) => void,
    ): void => {
      resolvePromise = resolve
      rejectPromise = reject
    },
  )
  return { promise, resolve: resolvePromise, reject: rejectPromise }
}
/** Scripted transport: abort errors the response body just like fetch. */
export interface ScriptedChatStream {
  readonly response: Response
  /** Enqueue bytes unless EOF or abort has already closed the body. */
  sendFrame(options: FrameOptions): void
  /** End the body without inventing a terminal SSE event. */
  end(): void
  /** Error the body once; later frames are ignored. */
  breakTransport(options: TransportErrorOptions): void
  /** Mirror fetch cancellation as a body AbortError. */
  bindSignal(options: SignalOptions): void
}
/** One complete or partial SSE frame supplied to a scripted body. */
export interface FrameOptions {
  readonly frame: string
}
/** Transport failure delivered to the pending body reader. */
export interface TransportErrorOptions {
  readonly error: unknown
}
/** Abort signal owned by the real turn. */
export interface SignalOptions {
  readonly signal: AbortSignal
}
/** Build a response fed by explicit frames, EOF or failure. */
export function createScriptedChatStream(): ScriptedChatStream {
  let controller!: ReadableStreamDefaultController<Uint8Array>
  let ended: boolean = false
  const body: ReadableStream<Uint8Array> = new ReadableStream({
    start(value: ReadableStreamDefaultController<Uint8Array>): void {
      controller = value
    },
  })
  function breakTransport(options: TransportErrorOptions): void {
    if (ended) return
    ended = true
    controller.error(options.error)
  }
  return {
    response: new Response(body),
    sendFrame(options: FrameOptions): void {
      if (!ended) controller.enqueue(new TextEncoder().encode(options.frame))
    },
    end(): void {
      if (!ended) {
        ended = true
        controller.close()
      }
    },
    breakTransport,
    bindSignal(options: SignalOptions): void {
      options.signal.addEventListener(
        'abort',
        (): void => {
          breakTransport({ error: new DOMException('Aborted', 'AbortError') })
        },
        { once: true },
      )
    },
  }
}
/** One POST observed at the fetch boundary. */
export interface RecordedChatRequest {
  readonly conversationId: string
  readonly body: Record<string, unknown>
  readonly signal: AbortSignal
}
/** Ordered synthetic responses for each conversation POST. */
export interface StreamFetchOptions {
  readonly scriptedChatStreamsByConversationId: Map<
    string,
    ScriptedChatStream[]
  >
}
/** Requests observed at the fetch boundary without replacing application behavior. */
export interface ChatStreamFetchRecording {
  readonly requests: RecordedChatRequest[]
}
/** Route each POST to the next scripted body for its conversation. */
export function stubChatStreamFetch(
  options: StreamFetchOptions,
): ChatStreamFetchRecording {
  const requests: RecordedChatRequest[] = []
  vi.stubGlobal(
    'fetch',
    async (url: string, init: RequestInit): Promise<Response> => {
      const conversationId: string =
        /conversations\/([^/]+)\/chat\/stream/.exec(url)?.[1] ?? ''
      const stream: ScriptedChatStream | undefined =
        options.scriptedChatStreamsByConversationId.get(conversationId)?.shift()
      if (stream === undefined || !(init.signal instanceof AbortSignal))
        throw new Error('Unscripted chat POST')
      requests.push({
        conversationId,
        body: JSON.parse(String(init.body)) as Record<string, unknown>,
        signal: init.signal,
      })
      stream.bindSignal({ signal: init.signal })
      return stream.response
    },
  )
  return { requests }
}
/** Stable conversation identifier and optional server title; omitted title uses the identifier. */
export interface ConversationFixtureOptions {
  readonly conversationId: string
  readonly title?: string | null
}
/** Build an API conversation without replacing store behavior. */
export function conversationFixture(
  options: ConversationFixtureOptions,
): MedaskDoctorsApiConversation {
  return {
    id: options.conversationId,
    title: options.title === undefined ? options.conversationId : options.title,
    doctor_id: 'doctor',
    lattice_conversation_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: null,
  }
}
/** Minimal injected HTTP adapter; individual tests supply delayed or failing operations. */
export function createChatApi(): MedaskDoctorsChatApi {
  return {
    conversations: {
      async list(): Promise<MedaskDoctorsApiConversation[]> {
        return []
      },
      async get(id: string): Promise<MedaskDoctorsApiConversation> {
        return conversationFixture({ conversationId: id })
      },
      async listMessages(): Promise<MedaskDoctorsApiMessage[]> {
        return []
      },
      async create(): Promise<MedaskDoctorsApiCreatedConversation> {
        return {
          conversation_id: 'C',
          lattice_conversation_id: null,
          title: 'C',
          created_at: '2026-01-01T00:00:00Z',
        }
      },
      async rename(
        options: Parameters<MedaskDoctorsChatApi['conversations']['rename']>[0],
      ): Promise<MedaskDoctorsApiConversation> {
        return { ...conversationFixture(options), title: options.title }
      },
      async remove(): Promise<void> {},
    },
    conversationDocuments: {
      async list(): Promise<MedaskDoctorsApiConversationDocument[]> {
        return []
      },
      async upload(): Promise<MedaskDoctorsApiConversationDocument> {
        throw new Error('Upload not scripted')
      },
      async remove(): Promise<void> {},
    },
    doctorsMe: {
      async usage(): Promise<DoctorsUsageSnapshot> {
        return { used_percentage: 0, resets_at_label: '' }
      },
      async sidebarSummary(): Promise<DoctorSidebarSummary> {
        return {
          doctor_name: 'Doctor',
          specialty_label: '',
          location_label: '',
          initials: 'D',
        }
      },
    },
    chat: {
      buildStreamUrl(id: string): string {
        return `/conversations/${id}/chat/stream`
      },
      buildStreamHeaders(): Record<string, string> {
        return {}
      },
    },
  }
}
/** App-scoped adapter and access state; access defaults open for signed-in journeys. */
/** Real Pinia store and its app-scoped dependency container. */
export interface ChatTestStoreOptions {
  readonly api: MedaskDoctorsChatApi
  readonly openAccess?: boolean
}
/** Real Pinia store and its app-scoped dependency container. */
export interface ChatTestStore {
  readonly store: ReturnType<typeof useMedaskDoctorsChatStore>
  readonly pinia: Pinia
}
/** Construct the real store with an app-scoped injected HTTP adapter. */
export function createChatTestStore(
  options: ChatTestStoreOptions,
): ChatTestStore {
  const app: App = createApp({})
  const pinia: Pinia = createPinia()
  app.use(pinia)
  app.provide(medaskDoctorsChatApiKey, options.api)
  setActivePinia(pinia)
  const store: ReturnType<typeof useMedaskDoctorsChatStore> =
    useMedaskDoctorsChatStore()
  if (options.openAccess !== false) store.openChatAccess()
  return { store, pinia }
}
/** Server history to load through the real store mapper and transcript. */
export interface SeedLoadedConversationOptions extends ConversationFixtureOptions {
  readonly api: MedaskDoctorsChatApi
  readonly store: ReturnType<typeof useMedaskDoctorsChatStore>
  readonly apiMessages?: MedaskDoctorsApiMessage[]
}
/** Load API rows through the real mapper and transcript publication boundary. */
export async function seedLoadedConversation(
  options: SeedLoadedConversationOptions,
): Promise<void> {
  options.api.conversations.get =
    async (): Promise<MedaskDoctorsApiConversation> =>
      conversationFixture(options)
  options.api.conversations.listMessages = async (): Promise<
    MedaskDoctorsApiMessage[]
  > => options.apiMessages ?? []
  await options.store.loadConversation({
    conversationId: options.conversationId,
  })
}
