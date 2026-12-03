import type { ChatTurnOutcome } from '@/types/medaskDoctors'
import type {
  AddStatusMessageOptions,
  AppendAssistantMessageTextOptions,
  MarkAssistantMessageCompletedOptions,
  MarkAssistantMessageFailedOptions,
} from '@/lib/chatTurn'
import type { Mock } from 'vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createScriptedChatStream } from '@/lib/__tests__/chatStreamTestDoubles'
import { createChatTurn } from '@/lib/chatTurn'
import type { AssistantMessageWriter, ChatTurn } from '@/lib/chatTurn'

/** Minimal real response body; tests control when the network produces bytes. */
interface TestStreamResponse {
  response: Response
  send: (frame: string) => void
  end: () => void
  fail: () => void
}
/** Create a body that remains open until the test explicitly ends or errors it. */
function streamResponse(): TestStreamResponse {
  let controller: ReadableStreamDefaultController<Uint8Array>
  const body: ReadableStream<Uint8Array> = new ReadableStream({
    start(
      value: ReadableStreamDefaultController<Uint8Array<ArrayBufferLike>>,
    ): void {
      controller = value
    },
  })
  return {
    response: new Response(body),
    send(frame: string): void {
      controller.enqueue(new TextEncoder().encode(frame))
    },
    end(): void {
      controller.close()
    },
    fail(): void {
      controller.error(new TypeError('private detail'))
    },
  }
}
const completed: string =
  'event: control\ndata: {"type":"completed","data":{"response":"Final"}}\n\n'
const errorFrame: string =
  'event: control\ndata: {"type":"error","code":"oops","message":"Failed"}\n\n'
const delta: string = 'event: delta\ndata: {"type":"delta","text":"part"}\n\n'
const done: string = 'event: control\ndata: {"type":"done"}\n\n'
/** Record ordered writes without owning transcript state. */
function recordingWriter(calls: string[]): AssistantMessageWriter {
  return {
    addStatusMessage({ statusMessage }: AddStatusMessageOptions): void {
      calls.push(`status:${statusMessage}`)
    },
    appendAssistantMessageText({
      text,
    }: AppendAssistantMessageTextOptions): void {
      calls.push(`delta:${text}`)
    },
    markAssistantMessageCompleted({
      response,
    }: MarkAssistantMessageCompletedOptions): void {
      calls.push(`completed:${response}`)
    },
    markAssistantMessageFailed({
      errorCode,
      errorMessage,
    }: MarkAssistantMessageFailedOptions): void {
      calls.push(`failed:${errorCode}:${errorMessage}`)
    },
    markAssistantMessageInterrupted(): void {
      calls.push('interrupted')
    },
  }
}
/** Construct one inert turn using the production stream endpoint default. */
function turn(calls: string[]): ChatTurn {
  return createChatTurn({
    chatTurnQuestion: {
      conversationId: 'A',
      question: 'Q',
      agentSpeedMode: 'thinking',
      conversationDocumentIds: ['doc'],
    },
    assistantMessageWriter: recordingWriter(calls),
  })
}
/** Drain a bounded number of microtasks so scripted reads publish. */
async function drain(): Promise<void> {
  for (let index: number = 0; index < 12; index += 1) await Promise.resolve()
}
interface TurnCase {
  readonly id: string
  readonly frames: string
  readonly expected: readonly string[]
  readonly outcome: string
  readonly broken?: boolean
  readonly abort?: boolean
  readonly cancel?: boolean
  readonly status?: number
  readonly body?: string
  readonly fetchError?: boolean
  readonly nullBody?: boolean
}
const cases: readonly TurnCase[] = [
  {
    id: 'A42',
    frames: completed,
    expected: ['completed:Final'],
    outcome: 'completed',
  },
  {
    id: 'A43',
    frames: delta + completed,
    expected: ['delta:part', 'completed:Final'],
    outcome: 'completed',
  },
  {
    id: 'A45',
    frames: errorFrame,
    expected: ['failed:oops:Failed'],
    outcome: 'failed',
  },
  {
    id: 'A47',
    frames: errorFrame,
    expected: ['failed:oops:Failed'],
    outcome: 'failed',
    abort: true,
  },
  {
    id: 'A44',
    frames: completed,
    expected: ['completed:Final'],
    outcome: 'completed',
  },
  {
    id: 'A46',
    frames: errorFrame + done,
    expected: ['failed:oops:Failed'],
    outcome: 'failed',
  },
  {
    id: 'A48',
    frames: '',
    status: 503,
    body: '{"errors":{"msg":["Busy"]}}',
    expected: ['failed:stream_request_failed:Busy'],
    outcome: 'failed',
  },
  {
    id: 'A49',
    frames: '',
    status: 500,
    body: 'invalid',
    expected: ['failed:stream_request_failed:Stream failed: 500'],
    outcome: 'failed',
  },
  {
    id: 'A50',
    frames: '',
    fetchError: true,
    expected: [
      'failed:stream_transport_error:The connection to the research service was lost.',
    ],
    outcome: 'failed',
  },
  {
    id: 'A51',
    frames: '',
    nullBody: true,
    expected: [
      'failed:stream_transport_error:The connection to the research service was lost.',
    ],
    outcome: 'failed',
  },
  {
    id: 'A54',
    frames: delta,
    cancel: true,
    expected: ['delta:part', 'interrupted'],
    outcome: 'interrupted',
  },
  {
    id: 'A52',
    frames: done,
    expected: ['interrupted'],
    outcome: 'interrupted',
  },
  {
    id: 'A53',
    frames: delta,
    expected: ['delta:part', 'interrupted'],
    outcome: 'interrupted',
  },
  {
    id: 'A55',
    frames: completed,
    expected: ['completed:Final'],
    outcome: 'completed',
    broken: true,
  },
  {
    id: 'A56',
    frames: completed + delta + 'event: status\ndata: {"message":"Late"}\n\n',
    expected: ['completed:Final'],
    outcome: 'completed',
  },
]
describe('ChatTurn', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  it.each(cases)(
    'settles by terminal rule $id',
    async (testCase: TurnCase): Promise<void> => {
      const warning: import('vitest').MockInstance<
        (...values: unknown[]) => void
      > = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
      const stream: ReturnType<typeof createScriptedChatStream> =
        createScriptedChatStream()
      vi.stubGlobal('fetch', async (): Promise<Response> => {
        if (testCase.fetchError) throw new TypeError('SECRET')
        if (testCase.status)
          return new Response(testCase.body, { status: testCase.status })
        return testCase.nullBody ? new Response(null) : stream.response
      })
      const calls: string[] = []
      const chatTurn: ChatTurn = turn(calls)
      const result: Promise<string> = chatTurn.start()
      stream.sendFrame({ frame: testCase.frames })
      await drain()
      if (testCase.cancel) chatTurn.cancel()
      if (testCase.abort)
        stream.breakTransport({
          error: new DOMException('Aborted', 'AbortError'),
        })
      else if (testCase.broken)
        stream.breakTransport({ error: new TypeError('SECRET') })
      else stream.end()
      expect(await result).toBe(testCase.outcome)
      expect(chatTurn.outcome).toBe(testCase.outcome)
      expect(calls).toEqual(testCase.expected)
      expect(JSON.stringify(warning.mock.calls)).not.toContain('SECRET')
      if (testCase.fetchError)
        expect(warning).toHaveBeenCalledWith(
          'MedAsk: ignoring stream frame (event=transport, reason=TypeError)',
        )
    },
  )
  it.each([
    ['A48', 503, '{"errors":{"msg":["Busy"]}}', 'Busy'],
    ['A49', 500, 'invalid', 'Stream failed: 500'],
  ] as const)(
    '%s rejects HTTP without reading as frames',
    async (
      _id: 'A48' | 'A49',
      status: 503 | 500,
      body: 'invalid' | '{"errors":{"msg":["Busy"]}}',
      message: 'Busy' | 'Stream failed: 500',
    ): Promise<void> => {
      vi.stubGlobal(
        'fetch',
        async (): Promise<Response> => new Response(body, { status }),
      )
      const calls: string[] = []
      expect(await turn(calls).start()).toBe('failed')
      expect(calls).toEqual([`failed:stream_request_failed:${message}`])
    },
  )
  it.each(['A50', 'A51'])(
    '%s reports safe transport failure',
    async (id: string): Promise<void> => {
      const warning: import('vitest').MockInstance<
        (...values: unknown[]) => void
      > = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
      vi.stubGlobal('fetch', async (): Promise<Response> => {
        if (id === 'A50') throw new TypeError('SECRET')
        return new Response(null)
      })
      const calls: string[] = []
      expect(await turn(calls).start()).toBe('failed')
      expect(calls).toEqual([
        'failed:stream_transport_error:The connection to the research service was lost.',
      ])
      expect(JSON.stringify(warning.mock.calls)).not.toContain('SECRET')
    },
  )
  it('A54 A57 A59 A126 cancels synchronously and sends exactly one correctly shaped POST', async (): Promise<void> => {
    const stream: ReturnType<typeof streamResponse> = streamResponse()
    let request: RequestInit | undefined
    const fetchStub: Mock<
      (url: string, init: RequestInit) => Promise<Response>
    > = vi.fn(async (url: string, init: RequestInit): Promise<Response> => {
      expect(url).toContain('/conversations/A/chat/stream')
      request = init
      return stream.response
    })
    vi.stubGlobal('fetch', fetchStub)
    const calls: string[] = []
    const chatTurn: ChatTurn = turn(calls)
    const result: Promise<ChatTurnOutcome> = chatTurn.start()
    expect(chatTurn.start()).toBe(result)
    stream.send(delta)
    await drain()
    chatTurn.cancel()
    expect(calls).toEqual(['delta:part', 'interrupted'])
    expect(request?.signal?.aborted).toBe(true)
    expect(request?.credentials).toBe('include')
    expect(JSON.parse(String(request?.body))).toEqual({
      content: 'Q',
      agent_speed_mode: 'thinking',
      conversation_document_ids: ['doc'],
    })
    stream.end()
    expect(await result).toBe('interrupted')
    expect(fetchStub).toHaveBeenCalledTimes(1)
  })
  it('A58 A127 releases an open completed body without changing its outcome', async (): Promise<void> => {
    const stream: ReturnType<typeof streamResponse> = streamResponse()
    let signal: AbortSignal | null | undefined
    vi.stubGlobal(
      'fetch',
      async (_url: string, init: RequestInit): Promise<Response> => {
        signal = init.signal
        return stream.response
      },
    )
    const calls: string[] = []
    const chatTurn: ChatTurn = turn(calls)
    const result: Promise<ChatTurnOutcome> = chatTurn.start()
    stream.send(completed)
    await drain()
    expect(chatTurn.outcome).toBe('completed')
    expect(chatTurn.isTransportOpen).toBe(true)
    chatTurn.cancel()
    expect(signal?.aborted).toBe(true)
    stream.end()
    expect(await result).toBe('completed')
    expect(chatTurn.isTransportOpen).toBe(false)
    chatTurn.cancel()
    expect(calls).toEqual(['completed:Final'])
  })
  it('A47 keeps failed after a transport AbortError', async (): Promise<void> => {
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    vi.stubGlobal('fetch', async (): Promise<Response> => stream.response)
    const calls: string[] = []
    const chatTurn: ChatTurn = turn(calls)
    const result: Promise<ChatTurnOutcome> = chatTurn.start()
    stream.sendFrame({ frame: errorFrame })
    await drain()
    stream.breakTransport({ error: new DOMException('Aborted', 'AbortError') })
    expect(await result).toBe('failed')
    expect(calls).toEqual(['failed:oops:Failed'])
  })
  it('A58 ignores cancel after the stream has ended', async (): Promise<void> => {
    const stream: ReturnType<typeof streamResponse> = streamResponse()
    let signal: AbortSignal | null | undefined
    vi.stubGlobal(
      'fetch',
      async (_url: string, init: RequestInit): Promise<Response> => {
        signal = init.signal
        return stream.response
      },
    )
    const calls: string[] = []
    const chatTurn: ChatTurn = turn(calls)
    const result: Promise<ChatTurnOutcome> = chatTurn.start()
    stream.send(completed + done)
    stream.end()
    expect(await result).toBe('completed')
    chatTurn.cancel()
    expect(signal?.aborted).toBe(false)
    expect(calls).toEqual(['completed:Final'])
  })
  it('A60 sends an empty conversation_document_ids array when nothing is attached', async (): Promise<void> => {
    let body: unknown
    vi.stubGlobal(
      'fetch',
      async (_url: string, init: RequestInit): Promise<Response> => {
        body = JSON.parse(String(init.body))
        return new Response(completed)
      },
    )
    await createChatTurn({
      chatTurnQuestion: {
        conversationId: 'A',
        question: 'Q',
        agentSpeedMode: 'instant',
        conversationDocumentIds: [],
      },
      assistantMessageWriter: recordingWriter([]),
    }).start()
    expect(body).toMatchObject({ conversation_document_ids: [] })
  })
  it('A128 drops an already queued completion when cancelled before its read resumes', async (): Promise<void> => {
    const stream: ReturnType<typeof streamResponse> = streamResponse()
    vi.stubGlobal('fetch', async (): Promise<Response> => stream.response)
    const calls: string[] = []
    const chatTurn: ChatTurn = turn(calls)
    const result: Promise<ChatTurnOutcome> = chatTurn.start()
    await drain()
    stream.send(completed)
    chatTurn.cancel()
    stream.end()
    expect(await result).toBe('interrupted')
    expect(calls).toEqual(['interrupted'])
  })
})
