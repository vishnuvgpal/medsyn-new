import type { ReserveTurnResult } from '@/lib/conversationTranscript'
import type {
  DoctorsMessageStatus,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
/**
 * Cross-stack recorded-frame replay for the doctor streaming contract.
 *
 * Spec 45-streaming-bug T6 (parent §§6.5, 8.5, 8.6; AC17, AC18).
 *
 * The frames replayed here are NOT written by hand. They are read from
 * `recordedMedAskFrames.json`, the single committed recording that
 * `lattice/src/apps/medask_doctors_backend/tests/services/chat/test_cross_stack_streaming_contract.py`
 * asserts against a live run of the real Python chain on every Python test
 * run. Per-run uuids and latency are normalised to fixed placeholders in that
 * recording. Both language contract suites therefore assert the same bytes,
 * and a frame-shape change fails the Python suite instead of rotting here.
 *
 * No network is used: `fetch` is stubbed with a `ReadableStream` fixture.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { createConversationTranscript } from '@/lib/conversationTranscript'
import type { ConversationTranscript } from '@/lib/conversationTranscript'

const APPROVED_ANSWER: 'A low-FODMAP diet may help.' =
  'A low-FODMAP diet may help.'
const REASONING_SENTINEL: 'PRIVATE-REASONING-SENTINEL-DO-NOT-EMIT' =
  'PRIVATE-REASONING-SENTINEL-DO-NOT-EMIT'

const RECORDED_FIXTURE_PATH: string = resolve(
  process.cwd(),
  'src/composables/__tests__/recordedMedAskFrames.json',
)

const RECORDED: Record<string, string[]> = JSON.parse(
  readFileSync(RECORDED_FIXTURE_PATH, 'utf-8'),
) as Record<string, string[]>

/** Recorded frames for a typed reasoning-plus-text upstream turn. */
const RECORDED_TYPED_SUCCESS: string[] = RECORDED.typed_success ?? []

/** Recorded frames for the same answer delivered as a legacy string upstream. */
const RECORDED_LEGACY_SUCCESS: string[] = RECORDED.legacy_success ?? []

/** Recorded frames for a turn whose final answer was reasoning only. */
const RECORDED_EMPTY_MODEL_RESPONSE: string[] =
  RECORDED.empty_model_response ?? []

/** Recorded success frames with no delta at all (coalesced/updates-only transport). */
const RECORDED_NO_DELTA_SUCCESS: string[] = RECORDED.no_delta_success ?? []

/**
 * A hostile frame that carries private reasoning in a field the SPA must ignore.
 *
 * It is deliberately NOT part of the recorded contract — no Lattice producer
 * emits it. It exists so the redaction assertions below have something real to
 * reject; without it they would pass for any implementation.
 */
const REASONING_LEAK_FRAME: string =
  'event: control\ndata: {"type": "reasoning", "summary": "' +
  REASONING_SENTINEL +
  '", "data": {"response": "' +
  REASONING_SENTINEL +
  '"}}\n\n'

function streamFromFrames(frames: string[]): ReadableStream<Uint8Array> {
  const encoder: TextEncoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    start(controller: ReadableStreamDefaultController<Uint8Array>): void {
      for (const frame of frames) {
        controller.enqueue(encoder.encode(frame))
      }
      controller.close()
    },
  })
}

function stubOkStream(frames: string[]): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (): Promise<Response> =>
        ({
          ok: true,
          status: 200,
          body: streamFromFrames(frames),
        }) as unknown as Response,
    ),
  )
}

async function replay(frames: string[]): Promise<ConversationTranscript> {
  stubOkStream(frames)
  const transcript: ConversationTranscript = createConversationTranscript({
    conversationId: 'conv-1',
  })
  transcript.acceptHistory({
    ticket: transcript.beginHistoryLoad(),
    title: null,
    messages: [],
  })
  const admission: ReserveTurnResult = transcript.reserveTurn()
  if (admission.kind !== 'reserved') throw new Error('Expected admission')
  await admission.reservation.start({
    question: 'Does a low-FODMAP diet help IBS?',
    agentSpeedMode: 'instant',
    conversationDocumentIds: [],
  })
  return transcript
}

describe('cross-stack recorded frame replay', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  afterEach((): void => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('reads a non-empty recording for every declared scenario', (): void => {
    expect(Object.keys(RECORDED).sort()).toEqual([
      'empty_model_response',
      'legacy_success',
      'no_delta_success',
      'typed_success',
    ])
    for (const frames of Object.values(RECORDED)) {
      expect(frames.length).toBeGreaterThan(0)
    }
  })

  it('finalizes the typed-content recorded success sequence', async (): Promise<void> => {
    const store: Awaited<ReturnType<typeof replay>> = await replay(
      RECORDED_TYPED_SUCCESS,
    )

    const last: ReadonlyDoctorsMessage | undefined =
      store.messages.value[store.messages.value.length - 1]
    expect(last?.status).toBe('completed')
    expect(last?.content).toBe(APPROVED_ANSWER)
    expect(store.messages.value[store.messages.value.length - 1]?.status).toBe(
      'completed',
    )
    expect(store.isAwaitingAnswer.value).toBe(false)
    expect(store.statusMessages.value).toContain('PubMed search started.')
  })

  it('reaches identical terminal state for the legacy-string recorded sequence', async (): Promise<void> => {
    const typed: Awaited<ReturnType<typeof replay>> = await replay(
      RECORDED_TYPED_SUCCESS,
    )
    const typedLast: ReadonlyDoctorsMessage | undefined =
      typed.messages.value[typed.messages.value.length - 1]
    const typedState: {
      status: DoctorsMessageStatus | undefined
      content: string | undefined
      outcome: DoctorsMessageStatus | undefined
      isAwaitingAnswer: boolean
    } = {
      status: typedLast?.status,
      content: typedLast?.content,
      outcome: typed.messages.value[typed.messages.value.length - 1]?.status,
      isAwaitingAnswer: typed.isAwaitingAnswer.value,
    }

    setActivePinia(createPinia())
    vi.unstubAllGlobals()

    const legacy: Awaited<ReturnType<typeof replay>> = await replay(
      RECORDED_LEGACY_SUCCESS,
    )
    const legacyLast: ReadonlyDoctorsMessage | undefined =
      legacy.messages.value[legacy.messages.value.length - 1]

    expect({
      status: legacyLast?.status,
      content: legacyLast?.content,
      outcome: legacy.messages.value[legacy.messages.value.length - 1]?.status,
      isAwaitingAnswer: legacy.isAwaitingAnswer.value,
    }).toEqual(typedState)
  })

  it('finalizes the no-delta recorded success sequence', async (): Promise<void> => {
    const store: Awaited<ReturnType<typeof replay>> = await replay(
      RECORDED_NO_DELTA_SUCCESS,
    )

    const last: ReadonlyDoctorsMessage | undefined =
      store.messages.value[store.messages.value.length - 1]
    expect(last?.status).toBe('completed')
    expect(last?.content).toBe(APPROVED_ANSWER)
  })

  it('marks the turn failed with the typed code on the recorded error sequence', async (): Promise<void> => {
    const store: Awaited<ReturnType<typeof replay>> = await replay(
      RECORDED_EMPTY_MODEL_RESPONSE,
    )

    const last: ReadonlyDoctorsMessage | undefined =
      store.messages.value[store.messages.value.length - 1]
    expect(last?.status).toBe('failed')
    expect(last?.errorCode).toBe('empty_model_response')
    expect(last?.errorMessage).toBe(
      'The research service finished without a visible answer.',
    )
    expect(store.messages.value[store.messages.value.length - 1]?.status).toBe(
      'failed',
    )
    expect(store.isAwaitingAnswer.value).toBe(false)
  })

  it('keeps the failed turn failed after the trailing done frame', async (): Promise<void> => {
    const store: Awaited<ReturnType<typeof replay>> = await replay(
      RECORDED_EMPTY_MODEL_RESPONSE,
    )

    const last: ReadonlyDoctorsMessage | undefined =
      store.messages.value[store.messages.value.length - 1]
    expect(last?.status).not.toBe('interrupted')
    expect(last?.status).toBe('failed')
    expect(store.messages.value[store.messages.value.length - 1]?.status).toBe(
      'failed',
    )
  })

  it('renders the answer but drops a frame that smuggles reasoning', async (): Promise<void> => {
    const first: string = RECORDED_TYPED_SUCCESS[0]!
    const rest: string[] = RECORDED_TYPED_SUCCESS.slice(1)
    const store: Awaited<ReturnType<typeof replay>> = await replay([
      first,
      REASONING_LEAK_FRAME,
      ...rest,
    ])

    const rendered: string = JSON.stringify(store.messages.value)
    expect(rendered).toContain(APPROVED_ANSWER)
    expect(rendered).not.toContain(REASONING_SENTINEL)
    expect(JSON.stringify(store.statusMessages.value)).not.toContain(
      REASONING_SENTINEL,
    )
  })

  it('never renders the reasoning sentinel from any recorded sequence', async (): Promise<void> => {
    for (const frames of [
      RECORDED_TYPED_SUCCESS,
      RECORDED_LEGACY_SUCCESS,
      RECORDED_NO_DELTA_SUCCESS,
      RECORDED_EMPTY_MODEL_RESPONSE,
    ]) {
      setActivePinia(createPinia())
      vi.unstubAllGlobals()
      const store: Awaited<ReturnType<typeof replay>> = await replay(frames)
      expect(JSON.stringify(store.messages.value)).not.toContain(
        REASONING_SENTINEL,
      )
      expect(JSON.stringify(store.statusMessages.value)).not.toContain(
        REASONING_SENTINEL,
      )
    }
  })

  it('replays the recorded success sequence split across frame boundaries', async (): Promise<void> => {
    const joined: string = RECORDED_TYPED_SUCCESS.join('')
    const midpoint: number = Math.floor(joined.length / 2)
    const store: Awaited<ReturnType<typeof replay>> = await replay([
      joined.slice(0, midpoint),
      joined.slice(midpoint),
    ])

    const last: ReadonlyDoctorsMessage | undefined =
      store.messages.value[store.messages.value.length - 1]
    expect(last?.status).toBe('completed')
    expect(last?.content).toBe(APPROVED_ANSWER)
  })
})
