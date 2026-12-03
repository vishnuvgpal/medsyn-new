import type {
  ReserveTurnResult,
  HistoryLoadTicket,
} from '@/lib/conversationTranscript'
import type { ReservedTurnResult } from '@/types/medaskDoctors'
import type { RecordedChatRequest } from '@/lib/__tests__/chatStreamTestDoubles'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import {
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { createConversationTranscript } from '@/lib/conversationTranscript'
import type { ConversationTranscript } from '@/lib/conversationTranscript'
import type {
  DoctorsMessage,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'

function loaded(): ConversationTranscript {
  const transcript: ConversationTranscript = createConversationTranscript({
    conversationId: 'A',
  })
  transcript.acceptHistory({
    ticket: transcript.beginHistoryLoad(),
    title: null,
    messages: [],
  })
  return transcript
}
describe('ConversationTranscript', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  it('releases its reservation and permits retry when startup throws before publication', async (): Promise<void> => {
    const transcript: ConversationTranscript = loaded()
    const admission: ReserveTurnResult = transcript.reserveTurn()
    if (admission.kind !== 'reserved') throw new Error('not reserved')
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map(),
      })
    await expect(
      admission.reservation.start({
        get question(): string {
          throw new Error('Cannot read question')
        },
        agentSpeedMode: 'thinking',
        conversationDocumentIds: [],
      }),
    ).resolves.toEqual({ kind: 'startupFailed' })
    expect(transcript.messages.value).toEqual([])
    expect(recording.requests).toEqual([])
    expect(transcript.isAwaitingAnswer.value).toBe(false)
    const retry: ReserveTurnResult = transcript.reserveTurn()
    expect(retry.kind).toBe('reserved')
    if (retry.kind === 'reserved') retry.reservation.release()
  })

  it.each([1, 2])(
    'releases the slot without partial rows when local ID allocation %i fails',
    async (failureCall: number): Promise<void> => {
      const browserCrypto: Crypto = globalThis.crypto
      let allocations: number = 0
      vi.stubGlobal('crypto', {
        getRandomValues(bytes: Uint8Array): Uint8Array {
          allocations += 1
          if (allocations === failureCall)
            throw new Error('Random source unavailable')
          return browserCrypto.getRandomValues(bytes)
        },
      })
      const transcript: ConversationTranscript = loaded()
      const admission: ReserveTurnResult = transcript.reserveTurn()
      if (admission.kind !== 'reserved') throw new Error('not reserved')
      const stream: ReturnType<typeof createScriptedChatStream> =
        createScriptedChatStream()
      const recording: ReturnType<typeof stubChatStreamFetch> =
        stubChatStreamFetch({
          scriptedChatStreamsByConversationId: new Map([['A', [stream]]]),
        })
      await expect(
        admission.reservation.start({
          question: 'Q',
          agentSpeedMode: 'thinking',
          conversationDocumentIds: [],
        }),
      ).resolves.toEqual({ kind: 'startupFailed' })
      expect(transcript.messages.value).toEqual([])
      expect(recording.requests).toEqual([])
      expect(transcript.isAwaitingAnswer.value).toBe(false)
      const retry: ReserveTurnResult = transcript.reserveTurn()
      if (retry.kind !== 'reserved') throw new Error('retry not reserved')
      const result: Promise<ReservedTurnResult> = retry.reservation.start({
        question: 'Retry',
        agentSpeedMode: 'thinking',
        conversationDocumentIds: [],
      })
      stream.end()
      expect(await result).toEqual({ kind: 'settled', outcome: 'interrupted' })
      expect(recording.requests).toHaveLength(1)
      expect(transcript.messages.value).toHaveLength(2)
      expect(transcript.isAwaitingAnswer.value).toBe(false)
    },
  )

  it('A81 A83 admits one reservation and appends both rows with attachment ids', async (): Promise<void> => {
    const transcript: ConversationTranscript = loaded()
    const released: ReserveTurnResult = transcript.reserveTurn()
    expect(released.kind).toBe('reserved')
    if (released.kind !== 'reserved') throw new Error('not reserved')
    released.reservation.release()
    const reserved: ReserveTurnResult = transcript.reserveTurn()
    if (reserved.kind !== 'reserved') throw new Error('not reserved')
    expect(transcript.isAwaitingAnswer.value).toBe(true)
    expect(transcript.reserveTurn()).toEqual({
      kind: 'rejected',
      reason: 'turnInProgress',
    })
    let finish: (() => void) | undefined
    vi.stubGlobal(
      'fetch',
      async (): Promise<Response> =>
        new Response(
          new ReadableStream({
            start(
              controller: ReadableStreamDefaultController<Uint8Array>,
            ): void {
              finish = (): void => controller.close()
            },
          }),
        ),
    )
    const result: Promise<ReservedTurnResult> = reserved.reservation.start({
      question: 'Q',
      agentSpeedMode: 'thinking',
      conversationDocumentIds: ['doc'],
    })
    reserved.reservation.release()
    expect(transcript.isAwaitingAnswer.value).toBe(true)
    expect(
      transcript.messages.value.map(
        (message: ReadonlyDoctorsMessage): unknown => ({
          role: message.role,
          content: message.content,
          ids: message.attachedDocumentIds,
        }),
      ),
    ).toEqual([
      { role: 'user', content: 'Q', ids: ['doc'] },
      { role: 'assistant', content: '', ids: ['doc'] },
    ])
    await Promise.resolve()
    finish?.()
    expect(await result).toEqual({ kind: 'settled', outcome: 'interrupted' })
  })
  it('A82 A91 cancels held work and rejects every late publication after close', async (): Promise<void> => {
    const transcript: ConversationTranscript = loaded()
    const ticket: HistoryLoadTicket = transcript.beginHistoryLoad()
    const reservation: ReserveTurnResult = transcript.reserveTurn()
    if (reservation.kind !== 'reserved') throw new Error('not reserved')
    transcript.holdFirstQuestion({ question: 'Q' })
    transcript.close()
    expect(
      await reservation.reservation.start({
        question: 'Q',
        agentSpeedMode: 'thinking',
        conversationDocumentIds: [],
      }),
    ).toEqual({ kind: 'cancelled' })
    transcript.updateTitle({ title: 'late' })
    transcript.holdFirstQuestion({ question: 'late' })
    expect(
      transcript.acceptHistory({ ticket, title: 'late', messages: [] }),
    ).toBe('superseded')
    expect(transcript.title.value).toBe(null)
    expect(transcript.messages.value).toEqual([])
    expect(transcript.takeHeldFirstQuestion()).toBe(null)
    expect(transcript.reserveTurn()).toEqual({
      kind: 'rejected',
      reason: 'transcriptClosed',
    })
  })
  it('A87 records first-load failure and keeps loaded history on refresh failure', (): void => {
    const transcript: ReturnType<typeof createConversationTranscript> =
      createConversationTranscript({ conversationId: 'A' })
    expect(transcript.reserveTurn()).toEqual({
      kind: 'rejected',
      reason: 'historyNotLoaded',
    })
    transcript.rejectHistory({ ticket: transcript.beginHistoryLoad() })
    expect(transcript.historyLoadState.value).toBe('failed')
    transcript.acceptHistory({
      ticket: transcript.beginHistoryLoad(),
      title: 'T',
      messages: [],
    })
    transcript.rejectHistory({ ticket: transcript.beginHistoryLoad() })
    expect(transcript.historyLoadState.value).toBe('loaded')
  })
  it('A92 A93 takes a held question once only after loaded and knows empty titles', (): void => {
    const transcript: ReturnType<typeof createConversationTranscript> =
      createConversationTranscript({ conversationId: 'A' })
    expect(transcript.hasKnownEmptyTitle()).toBe(false)
    transcript.holdFirstQuestion({ question: 'Q' })
    expect(transcript.takeHeldFirstQuestion()).toBe(null)
    transcript.acceptHistory({
      ticket: transcript.beginHistoryLoad(),
      title: null,
      messages: [],
    })
    expect(transcript.hasKnownEmptyTitle()).toBe(true)
    expect(transcript.takeHeldFirstQuestion()).toBe('Q')
    expect(transcript.takeHeldFirstQuestion()).toBe(null)
    transcript.updateTitle({ title: '' })
    expect(transcript.hasKnownEmptyTitle()).toBe(true)
    transcript.updateTitle({ title: 'T' })
    expect(transcript.hasKnownEmptyTitle()).toBe(false)
  })
  it('A94 A95 publishes deeply readonly messages with exactly the original keys', (): void => {
    expectTypeOf<keyof ReadonlyDoctorsMessage>().toEqualTypeOf<
      keyof DoctorsMessage
    >()
    const transcript: ConversationTranscript = loaded()
    transcript.acceptHistory({
      ticket: transcript.beginHistoryLoad(),
      title: null,
      messages: [
        {
          id: 'm',
          role: 'assistant',
          content: 'safe',
          attachedDocumentIds: ['doc'],
        },
      ],
    })
    vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    // @ts-expect-error published collection cannot be mutated
    transcript.messages.value.push({ id: 'bad', role: 'user', content: 'bad' })
    // @ts-expect-error published message cannot be mutated
    transcript.messages.value[0]!.content = 'bad'
    expect(transcript.messages.value).toHaveLength(1)
    expect(transcript.messages.value[0]?.content).toBe('safe')
  })
  it('copies reactive history without retaining external aliases', (): void => {
    const transcript: ConversationTranscript = loaded()
    const messages: DoctorsMessage[] = reactive<DoctorsMessage[]>([
      {
        id: 'm',
        role: 'assistant',
        content: 'safe',
        attachedDocumentIds: ['doc'],
        citations: [
          {
            tier: 1,
            badge: 'Reference',
            year: '2026',
            title: 'Original',
            meta: 'Fixture',
          },
        ],
      },
    ])
    transcript.acceptHistory({
      ticket: transcript.beginHistoryLoad(),
      title: null,
      messages,
    })
    messages[0]!.content = 'changed'
    messages[0]!.attachedDocumentIds!.push('foreign')
    messages[0]!.citations![0]!.title = 'Changed'
    expect(transcript.messages.value[0]?.content).toBe('safe')
    expect(transcript.messages.value[0]?.attachedDocumentIds).toEqual(['doc'])
    expect(transcript.messages.value[0]?.citations?.[0]?.title).toBe('Original')
  })
  it.each([
    { id: 'A88', prefix: 'partial', expected: 'partial' },
    { id: 'A89', prefix: '', expected: 'Safe failure' },
  ])(
    '$id retains partial content or uses safe error copy',
    async (options: {
      id: string
      prefix: string
      expected: string
    }): Promise<void> => {
      const transcript: ConversationTranscript = loaded()
      const stream: ReturnType<typeof createScriptedChatStream> =
        createScriptedChatStream()
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['A', [stream]]]),
      })
      const admission: ReserveTurnResult = transcript.reserveTurn()
      if (admission.kind !== 'reserved') throw new Error('Not admitted')
      const asking: Promise<ReservedTurnResult> = admission.reservation.start({
        question: 'Q',
        agentSpeedMode: 'thinking',
        conversationDocumentIds: [],
      })
      await flushPromises()
      if (options.prefix)
        stream.sendFrame({
          frame: `event: delta\ndata: {"type":"delta","text":"${options.prefix}"}\n\n`,
        })
      stream.sendFrame({
        frame:
          'event: control\ndata: {"type":"error","code":"safe_error","message":"Safe failure"}\n\n',
      })
      stream.end()
      await asking
      expect(transcript.messages.value).toHaveLength(2)
      expect(
        transcript.messages.value[transcript.messages.value.length - 1],
      ).toMatchObject({
        status: 'failed',
        content: options.expected,
        errorCode: 'safe_error',
        errorMessage: 'Safe failure',
      })
    },
  )
  it('A90 A129 ignores every writer call after close and preserves interruption without error code', async (): Promise<void> => {
    const transcript: ConversationTranscript = loaded()
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    stubChatStreamFetch({
      scriptedChatStreamsByConversationId: new Map([['A', [stream]]]),
    })
    const admission: ReserveTurnResult = transcript.reserveTurn()
    if (admission.kind !== 'reserved') throw new Error('Not admitted')
    const asking: Promise<ReservedTurnResult> = admission.reservation.start({
      question: 'Q',
      agentSpeedMode: 'instant',
      conversationDocumentIds: [],
    })
    await flushPromises()
    stream.sendFrame({
      frame:
        'event: delta\ndata: {"type":"delta","text":"partial"}\n\nevent: status\ndata: {"type":"status","message":"Working"}\n\n',
    })
    await flushPromises()
    transcript.close()
    stream.sendFrame({
      frame:
        'event: delta\ndata: {"type":"delta","text":"late"}\n\nevent: status\ndata: {"type":"status","message":"late"}\n\nevent: control\ndata: {"type":"completed","data":{"response":"late"}}\n\n',
    })
    await asking
    expect(
      transcript.messages.value[transcript.messages.value.length - 1],
    ).toMatchObject({ status: 'interrupted', content: 'partial' })
    expect(
      transcript.messages.value[transcript.messages.value.length - 1]
        ?.errorCode,
    ).toBeUndefined()
    expect(transcript.statusMessages.value).toEqual(['Working'])
    expect(transcript.isClosed.value).toBe(true)
  })
  it('A130 keeps a newer turn live when an older completed response reaches end-of-stream', async (): Promise<void> => {
    const transcript: ConversationTranscript = loaded()
    const older: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const newer: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['A', [older, newer]]]),
      })
    const firstAdmission: ReserveTurnResult = transcript.reserveTurn()
    if (firstAdmission.kind !== 'reserved') throw new Error('Not admitted')
    const first: Promise<ReservedTurnResult> = firstAdmission.reservation.start(
      {
        question: 'first',
        agentSpeedMode: 'instant',
        conversationDocumentIds: [],
      },
    )
    await flushPromises()
    older.sendFrame({
      frame:
        'event: control\ndata: {"type":"completed","data":{"response":"first"}}\n\n',
    })
    await flushPromises()
    const secondAdmission: ReserveTurnResult = transcript.reserveTurn()
    if (secondAdmission.kind !== 'reserved') throw new Error('Not admitted')
    const second: Promise<ReservedTurnResult> =
      secondAdmission.reservation.start({
        question: 'second',
        agentSpeedMode: 'instant',
        conversationDocumentIds: [],
      })
    await flushPromises()
    older.end()
    await first
    expect(transcript.isAwaitingAnswer.value).toBe(true)
    transcript.close()
    await second
    expect(recording.requests[1]?.signal.aborted).toBe(true)
    expect(
      transcript.messages.value[transcript.messages.value.length - 1]?.status,
    ).toBe('interrupted')
    expect(transcript.messages.value[1]?.status).toBe('completed')
  })
  it('A130 aborts both still-open response bodies when a newer live turn is closed', async (): Promise<void> => {
    const transcript: ConversationTranscript = loaded()
    const older: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const newer: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['A', [older, newer]]]),
      })
    const firstAdmission: ReserveTurnResult = transcript.reserveTurn()
    if (firstAdmission.kind !== 'reserved') throw new Error('Not admitted')
    const first: Promise<ReservedTurnResult> = firstAdmission.reservation.start(
      {
        question: 'first',
        agentSpeedMode: 'instant',
        conversationDocumentIds: [],
      },
    )
    await flushPromises()
    older.sendFrame({
      frame:
        'event: control\ndata: {"type":"completed","data":{"response":"first"}}\n\n',
    })
    await flushPromises()
    const secondAdmission: ReserveTurnResult = transcript.reserveTurn()
    if (secondAdmission.kind !== 'reserved') throw new Error('Not admitted')
    const second: Promise<ReservedTurnResult> =
      secondAdmission.reservation.start({
        question: 'second',
        agentSpeedMode: 'instant',
        conversationDocumentIds: [],
      })
    await flushPromises()
    expect(
      recording.requests.map(
        (request: RecordedChatRequest): boolean => request.signal.aborted,
      ),
    ).toEqual([false, false])
    transcript.close()
    expect(
      recording.requests.map(
        (request: RecordedChatRequest): boolean => request.signal.aborted,
      ),
    ).toEqual([true, true])
    expect(await first).toEqual({ kind: 'settled', outcome: 'completed' })
    expect(await second).toEqual({ kind: 'settled', outcome: 'interrupted' })
    expect(transcript.messages.value[1]?.status).toBe('completed')
    expect(transcript.messages.value[3]?.status).toBe('interrupted')
  })
  it('A131 keeps a renamed title and only accepts the newest history ticket', (): void => {
    const transcript: ConversationTranscript = loaded()
    const old: HistoryLoadTicket = transcript.beginHistoryLoad()
    const latest: HistoryLoadTicket = transcript.beginHistoryLoad()
    transcript.updateTitle({ title: 'Chosen' })
    expect(
      transcript.acceptHistory({
        ticket: latest,
        title: null,
        messages: [{ id: 'new', role: 'user', content: 'new' }],
      }),
    ).toBe('accepted')
    expect(
      transcript.acceptHistory({ ticket: old, title: 'Old', messages: [] }),
    ).toBe('superseded')
    expect(transcript.title.value).toBe('Chosen')
    expect(transcript.messages.value[0]?.id).toBe('new')
  })
})
