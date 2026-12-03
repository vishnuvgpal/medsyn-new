import type {
  ChatTurnEvent,
  MedaskDoctorsParsedSseFrame,
  MedaskDoctorsSseControlPayload,
} from '@/types/medaskDoctors'
import {
  isMedaskDoctorsSseStatusPayload,
  readMedaskDoctorsSseDeltaText,
  toMedaskDoctorsSseControlPayload,
} from '@/types/medaskDoctors'

/** One byte chunk read from a chat response body. */
export interface ParseChunkOptions {
  readonly chunk: Uint8Array
}
/** Non-content diagnostic fields; rejected payloads must never be logged. */
export interface LogIgnoredChatStreamFrameOptions {
  readonly eventName: string | null
  readonly reason: string
}
/** Per-response decoder; unfinished frames remain private until a blank line arrives. */
export interface ChatStreamFrameParser {
  /** Decode a body chunk, returning only checked, complete events in wire order.
   * @param options - Bytes from this response only.
   * @returns Valid events; incomplete or invalid frames produce none.
   */
  parseChunk(options: ParseChunkOptions): ChatTurnEvent[]
}
interface RawFrameOptions {
  readonly rawFrame: string
}
interface PayloadOptions {
  readonly eventName: string | null
  readonly payload: unknown
}
interface ControlOptions {
  readonly controlPayload: MedaskDoctorsSseControlPayload
}
interface LineOptions {
  readonly lines: readonly string[]
  readonly prefix: string
}

/** Create an independent decoder for one turn; it never touches network or state.
 * @returns A parser whose buffer is not shared with any other stream.
 */
export function createChatStreamFrameParser(): ChatStreamFrameParser {
  const textDecoder: TextDecoder = new TextDecoder()
  let unparsedText: string = ''
  /** Retain this stream’s unfinished UTF-8/frame tail until the next chunk. */
  function parseChunk(options: ParseChunkOptions): ChatTurnEvent[] {
    unparsedText += textDecoder.decode(options.chunk, { stream: true })
    const frames: string[] = unparsedText.split('\n\n')
    unparsedText = frames.pop() ?? ''
    return frames
      .map((rawFrame: string): ChatTurnEvent | null =>
        buildChatTurnEvent({ rawFrame }),
      )
      .filter(
        (event: ChatTurnEvent | null): event is ChatTurnEvent => event !== null,
      )
  }
  return { parseChunk }
}

/** Report a rejected frame without including patient or model content.
 * @param options - Fixed event/reason diagnostics only.
 */
export function logIgnoredChatStreamFrame(
  options: LogIgnoredChatStreamFrameOptions,
): void {
  console.warn(
    `MedAsk: ignoring stream frame (event=${options.eventName ?? 'none'}, reason=${options.reason})`,
  )
}
/** Use the last matching SSE line, preserving the established wire semantics. */
function readLastLineValue(options: LineOptions): string | null {
  const matching: string | undefined = [...options.lines]
    .reverse()
    .find((line: string): boolean => line.startsWith(options.prefix))
  return matching?.slice(options.prefix.length) ?? null
}
/** Discard missing data silently and log invalid JSON without its content. */
function parseSseFrame(
  options: RawFrameOptions,
): MedaskDoctorsParsedSseFrame | null {
  const lines: string[] = options.rawFrame.split('\n')
  const eventName: string | null =
    readLastLineValue({ lines, prefix: 'event: ' })?.trim() ?? null
  const payloadText: string | null = readLastLineValue({
    lines,
    prefix: 'data: ',
  })
  if (!payloadText) return null
  try {
    const payload: unknown = JSON.parse(payloadText)
    return { eventName, payload }
  } catch {
    logIgnoredChatStreamFrame({ eventName, reason: 'unparseable_payload' })
    return null
  }
}
/** Build an event only after framing and JSON validation. */
function buildChatTurnEvent(options: RawFrameOptions): ChatTurnEvent | null {
  const frame: MedaskDoctorsParsedSseFrame | null = parseSseFrame(options)
  return frame === null ? null : buildEventForName(frame)
}
/** Validate each named event through its own payload guard. */
function buildEventForName(options: PayloadOptions): ChatTurnEvent | null {
  switch (options.eventName) {
    case 'status':
      return buildStatusEvent(options)
    case 'delta':
      return buildDeltaEvent(options)
    case 'control':
      return buildControlEvent(options)
    default:
      logIgnoredChatStreamFrame({
        eventName: options.eventName,
        reason: 'unknown_event_name',
      })
      return null
  }
}
/** Prefer known attachment status copy over provider messages. */
function buildStatusEvent(options: PayloadOptions): ChatTurnEvent | null {
  if (!isMedaskDoctorsSseStatusPayload(options.payload)) {
    logIgnoredChatStreamFrame({
      eventName: 'status',
      reason: 'payload_type_mismatch',
    })
    return null
  }
  const statusMessage: string =
    options.payload.status === 'reading_attached_documents'
      ? 'Reading attached documents…'
      : (options.payload.message ?? '')
  return statusMessage === '' ? null : { kind: 'status', statusMessage }
}
/** Accept only renderable text and ignore mismatched payload types. */
function buildDeltaEvent(options: PayloadOptions): ChatTurnEvent | null {
  const text: string = readMedaskDoctorsSseDeltaText(options.payload)
  if (text !== '') return { kind: 'delta', text }
  logIgnoredChatStreamFrame({
    eventName: 'delta',
    reason: 'no_renderable_text',
  })
  return null
}
/** Normalize supported terminal controls with safe error fallbacks. */
function buildControlEvent(options: PayloadOptions): ChatTurnEvent | null {
  const controlPayload: MedaskDoctorsSseControlPayload | null =
    toMedaskDoctorsSseControlPayload(options.payload)
  if (controlPayload !== null) return toControlEvent({ controlPayload })
  logIgnoredChatStreamFrame({
    eventName: 'control',
    reason: 'invalid_control_payload',
  })
  return null
}
/** Project validated controls onto the closed turn-event union. */
function toControlEvent(options: ControlOptions): ChatTurnEvent {
  const control: MedaskDoctorsSseControlPayload = options.controlPayload
  switch (control.type) {
    case 'completed':
      return { kind: 'completed', response: control.data.response }
    case 'error':
      return {
        kind: 'error',
        errorCode: control.code,
        errorMessage: control.message,
      }
    case 'done':
      return { kind: 'done' }
    default:
      return control
  }
}
