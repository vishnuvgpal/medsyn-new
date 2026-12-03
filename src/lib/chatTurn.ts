import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import {
  createChatStreamFrameParser,
  logIgnoredChatStreamFrame,
} from '@/lib/chatStreamFrameParser'
import type { ChatStreamFrameParser } from '@/lib/chatStreamFrameParser'
import type {
  ChatTurnEvent,
  ChatTurnOutcome,
  MedaskDoctorsAgentSpeedMode,
} from '@/types/medaskDoctors'

/** Progress copy from a validated status frame. */
export interface AddStatusMessageOptions {
  readonly statusMessage: string
}
/** Append-only answer fragment. */
export interface AppendAssistantMessageTextOptions {
  readonly text: string
}
/** Authoritative final answer, replacing streamed fragments. */
export interface MarkAssistantMessageCompletedOptions {
  readonly response: string
}
/** Safe error details; partial answer text is retained by the writer. */
export interface MarkAssistantMessageFailedOptions {
  readonly errorCode: string
  readonly errorMessage: string
}
/** Transcript-owned writer bound to exactly one assistant message. */
export interface AssistantMessageWriter {
  /** Append progress while live. @param options - Safe progress copy. */
  addStatusMessage(options: AddStatusMessageOptions): void
  /** Append answer text while live. @param options - Validated fragment. */
  appendAssistantMessageText(options: AppendAssistantMessageTextOptions): void
  /** Settle completed once. @param options - Authoritative final response. */
  markAssistantMessageCompleted(
    options: MarkAssistantMessageCompletedOptions,
  ): void
  /** Settle failed once. @param options - Safe failure code and copy. */
  markAssistantMessageFailed(options: MarkAssistantMessageFailedOptions): void
  /** Settle interrupted, preserving partial text. */
  markAssistantMessageInterrupted(): void
}
/** One admitted question; sent as the existing HTTP content field. */
export interface ChatTurnQuestion {
  readonly conversationId: string
  readonly question: string
  readonly agentSpeedMode: MedaskDoctorsAgentSpeedMode
  readonly conversationDocumentIds: readonly string[]
}
/** Existing HTTP client's stream address/auth seam. */
export interface ChatStreamApi {
  /** Build the existing endpoint. @param conversationId - Owning conversation. @returns URL. */
  buildStreamUrl(conversationId: string): string
  /** Read current authentication headers. @returns Headers for one POST. */
  buildStreamHeaders(): Record<string, string>
}
/** Construction inputs supplied by the transcript, never by a route continuation. */
export interface CreateChatTurnOptions {
  readonly chatTurnQuestion: ChatTurnQuestion
  readonly assistantMessageWriter: AssistantMessageWriter
  readonly chatStreamApi?: ChatStreamApi
}
/** One request's outcome and body lifetime, independent of navigation. */
export interface ChatTurn {
  readonly outcome: ChatTurnOutcome | null
  readonly isTransportOpen: boolean
  /** Start once; resolves at EOF, never rejects. @returns First terminal outcome. */
  start(): Promise<ChatTurnOutcome>
  /** Transcript close settles synchronously, then aborts any open transport. */
  cancel(): void
}
interface ResponseOptions {
  readonly response: Response
}
interface EventOptions {
  readonly chatTurnEvent: ChatTurnEvent
}
interface ErrorOptions {
  readonly error: unknown
}
interface ErrorBodyOptions {
  readonly errorBody: unknown
}

/** Own one POST, its first outcome and its transport until EOF.
 * @param options - Admitted question, bound writer and optional HTTP adapter.
 * @returns An inert turn; only start sends the request.
 */
export function createChatTurn(options: CreateChatTurnOptions): ChatTurn {
  const abortController: AbortController = new AbortController()
  const streamApi: ChatStreamApi =
    options.chatStreamApi ?? medaskDoctorsApiClient.chat
  const writer: AssistantMessageWriter = options.assistantMessageWriter
  let outcome: ChatTurnOutcome | null = null
  let startedTurn: Promise<ChatTurnOutcome> | null = null
  let isTransportOpen: boolean = false

  /** Send once and return the same EOF promise to every caller. */

  function start(): Promise<ChatTurnOutcome> {
    startedTurn ??= readTurnToEndOfStream()
    return startedTurn
  }
  /** Record interruption before abort; settled EOF has no resource left. */
  function cancel(): void {
    if (startedTurn !== null && !isTransportOpen) return
    settleAsInterrupted()
    abortController.abort()
  }
  /** Own the transport through EOF even after a terminal outcome. */
  async function readTurnToEndOfStream(): Promise<ChatTurnOutcome> {
    isTransportOpen = true
    try {
      if (!abortController.signal.aborted)
        await readResponse({ response: await openChatStream() })
    } catch (error: unknown) {
      settleFromThrownError({ error })
    } finally {
      isTransportOpen = false
    }
    settleAsInterrupted()
    return outcome ?? 'interrupted'
  }
  /** Post the admitted question with the existing client’s URL and headers. */
  function openChatStream(): Promise<Response> {
    const question: ChatTurnQuestion = options.chatTurnQuestion
    return fetch(streamApi.buildStreamUrl(question.conversationId), {
      method: 'POST',
      credentials: 'include',
      headers: streamApi.buildStreamHeaders(),
      body: JSON.stringify({
        content: question.question,
        agent_speed_mode: question.agentSpeedMode,
        conversation_document_ids: [...question.conversationDocumentIds],
      }),
      signal: abortController.signal,
    })
  }
  /** Translate HTTP rejection before attempting SSE decoding. */
  async function readResponse(responseOptions: ResponseOptions): Promise<void> {
    if (!responseOptions.response.ok) {
      await settleFromRejectedResponse(responseOptions)
      return
    }
    await readChatStream(responseOptions)
  }
  /** Decode this body until EOF, dropping any chunk read after abort. */
  async function readChatStream(
    responseOptions: ResponseOptions,
  ): Promise<void> {
    const body: ReadableStream<Uint8Array> | null =
      responseOptions.response.body
    if (body === null) throw new TypeError('Chat stream response has no body')
    const reader: ReadableStreamDefaultReader<Uint8Array> = body.getReader()
    const parser: ChatStreamFrameParser = createChatStreamFrameParser()
    try {
      while (true) {
        const chunk: ReadableStreamReadResult<Uint8Array> = await reader.read()
        if (chunk.done || abortController.signal.aborted) return
        parser
          .parseChunk({ chunk: chunk.value })
          .forEach((chatTurnEvent: ChatTurnEvent): void =>
            writeChatTurnEvent({ chatTurnEvent }),
          )
      }
    } finally {
      reader.releaseLock()
    }
  }
  /** Forward validated events only while the first outcome is unset. */
  function writeChatTurnEvent(eventOptions: EventOptions): void {
    if (outcome !== null) return
    const event: ChatTurnEvent = eventOptions.chatTurnEvent
    switch (event.kind) {
      case 'status':
        writer.addStatusMessage({ statusMessage: event.statusMessage })
        return
      case 'delta':
        writer.appendAssistantMessageText({ text: event.text })
        return
      case 'completed':
        settleAsCompleted({ response: event.response })
        return
      case 'error':
        settleAsFailed({
          errorCode: event.errorCode,
          errorMessage: event.errorMessage,
        })
        return
      case 'done':
        settleAsInterrupted()
        return
      default:
        return event
    }
  }
  /** Use safe API error copy or the HTTP fallback. */
  async function settleFromRejectedResponse(
    responseOptions: ResponseOptions,
  ): Promise<void> {
    const errorBody: unknown = await responseOptions.response
      .json()
      .catch((): null => null)
    settleAsFailed({
      errorCode: 'stream_request_failed',
      errorMessage:
        readApiErrorMessage({ errorBody }) ??
        `Stream failed: ${responseOptions.response.status}`,
    })
  }
  /** Ignore aborts and log non-content transport diagnostics. */
  function settleFromThrownError(errorOptions: ErrorOptions): void {
    if (
      errorOptions.error instanceof DOMException &&
      errorOptions.error.name === 'AbortError'
    )
      return
    logIgnoredChatStreamFrame({
      eventName: 'transport',
      reason:
        errorOptions.error instanceof Error
          ? errorOptions.error.name
          : 'unknown_error',
    })
    settleAsFailed({
      errorCode: 'stream_transport_error',
      errorMessage: 'The connection to the research service was lost.',
    })
  }
  /** Record completion before notifying the bound writer. */
  function settleAsCompleted(
    completedOptions: MarkAssistantMessageCompletedOptions,
  ): void {
    if (outcome !== null) return
    outcome = 'completed'
    writer.markAssistantMessageCompleted(completedOptions)
  }
  /** Record failure before notifying the bound writer. */
  function settleAsFailed(
    failedOptions: MarkAssistantMessageFailedOptions,
  ): void {
    if (outcome !== null) return
    outcome = 'failed'
    writer.markAssistantMessageFailed(failedOptions)
  }
  /** Record interruption before notifying the bound writer. */
  function settleAsInterrupted(): void {
    if (outcome !== null) return
    outcome = 'interrupted'
    writer.markAssistantMessageInterrupted()
  }
  return {
    get outcome(): ChatTurnOutcome | null {
      return outcome
    },
    get isTransportOpen(): boolean {
      return isTransportOpen
    },
    start,
    cancel,
  }
}
/** Narrow an unknown JSON object without accepting arrays. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
/** Read the first string error message from the API envelope. */
function readApiErrorMessage(options: ErrorBodyOptions): string | null {
  if (!isRecord(options.errorBody) || !isRecord(options.errorBody.errors))
    return null
  const messages: unknown = options.errorBody.errors.msg
  return Array.isArray(messages) && typeof messages[0] === 'string'
    ? messages[0]
    : null
}
