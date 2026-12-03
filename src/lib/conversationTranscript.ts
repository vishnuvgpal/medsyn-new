import { computed, readonly, ref, shallowRef } from 'vue'
import type { Ref, ShallowRef, ComputedRef } from 'vue'
import { createChatTurn } from '@/lib/chatTurn'
import { createLocalId } from '@/lib/localId'
import type {
  AssistantMessageWriter,
  ChatTurn,
  ChatStreamApi,
  ChatTurnQuestion,
  AddStatusMessageOptions,
  AppendAssistantMessageTextOptions,
  MarkAssistantMessageCompletedOptions,
  MarkAssistantMessageFailedOptions,
} from '@/lib/chatTurn'
import type {
  ChatTurnRejection,
  ConversationHistoryLoadState,
  DoctorsMessage,
  DoctorsCitation,
  HistoryAcceptance,
  ReadonlyDoctorsMessage,
  ReservedTurnResult,
} from '@/types/medaskDoctors'

/** One load's authority; later local edits independently protect messages and title. */
export interface HistoryLoadTicket {
  readonly loadNumber: number
  readonly messagesRevision: number
  readonly titleRevision: number
}
/** Complete server history and the ticket captured before its requests. */
export interface AcceptHistoryOptions {
  readonly ticket: HistoryLoadTicket
  readonly title: string | null
  readonly messages: readonly DoctorsMessage[]
}
/** Failed load identity. */
export interface RejectHistoryOptions {
  readonly ticket: HistoryLoadTicket
}
/** Local title change invalidates earlier history titles. */
export interface UpdateTitleOptions {
  readonly title: string | null
}
/** New-chat question held until this conversation accepts questions. */
export interface HoldFirstQuestionOptions {
  readonly question: string
}
/** Inputs known after the upload wait. */
export interface StartReservedTurnOptions extends Omit<
  ChatTurnQuestion,
  'conversationId'
> {
  /** Commit caller state synchronously after publication, before transport; must not throw. */
  readonly onPublished?: () => void
}
/** A synchronous slot whose start is effective at most once. */
export interface ChatTurnReservation {
  /** Check that close/release/start has not consumed this reservation. @returns Whether held. */
  isHeld(): boolean
  /** Append question/placeholder and send once. @param options - Admitted question inputs. @returns Settlement or cancellation, never rejects. */
  start(options: StartReservedTurnOptions): Promise<ReservedTurnResult>
  /** Free an unused reservation; started turns remain live. */
  release(): void
}
/** Admission result, returned before any upload or network wait. */
export type ReserveTurnResult =
  | { readonly kind: 'reserved'; readonly reservation: ChatTurnReservation }
  | { readonly kind: 'rejected'; readonly reason: ChatTurnRejection }
/** One conversation's only message writer and live-turn authority. */
export interface ConversationTranscript {
  /** Stable conversation whose history and turns this object owns. */
  readonly conversationId: string
  /** Loaded or locally renamed title; null is unknown/untitled. */
  readonly title: Readonly<Ref<string | null>>
  /** Deeply readonly current snapshot; replacements invalidate earlier array snapshots. */
  readonly messages: Readonly<Ref<readonly ReadonlyDoctorsMessage[]>>
  readonly statusMessages: Readonly<Ref<readonly string[]>>
  readonly historyLoadState: Readonly<Ref<ConversationHistoryLoadState>>
  readonly isClosed: Readonly<Ref<boolean>>
  /** Includes a reserved slot waiting for uploads, not just an open transport. */
  readonly isAwaitingAnswer: Readonly<Ref<boolean>>
  readonly isAcceptingQuestions: Readonly<Ref<boolean>>
  /** Distinguish loaded empty title from an unknown one. @returns True only while loaded/open/empty. */
  hasKnownEmptyTitle(): boolean
  /** Start a load without disabling loaded-history sends. @returns Latest load/revision ticket. */
  beginHistoryLoad(): HistoryLoadTicket
  /** Publish only the latest load's unchanged fields. @param options - Server history and ticket. @returns Whether this load had publication authority. */
  acceptHistory(options: AcceptHistoryOptions): HistoryAcceptance
  /** Record first-load failure, retaining loaded history on refresh failure. @param options - Failed ticket. */
  rejectHistory(options: RejectHistoryOptions): void
  /** Record local title authority unless closed. @param options - New title. */
  updateTitle(options: UpdateTitleOptions): void
  /** Keep a first question with its conversation. @param options - Nonempty question. */
  holdFirstQuestion(options: HoldFirstQuestionOptions): void
  /** Take once only when ready to admit. @returns Held question or null without consuming it. */
  takeHeldFirstQuestion(): string | null
  /** Admit synchronously; rejected attempts change nothing. @returns Reservation or precise rejection. */
  reserveTurn(): ReserveTurnResult
  /** Settle live work interrupted, close writes and release every open body, idempotently. */
  close(): void
}
/** Construction identity and optional HTTP seam supplied by the store. */
export interface CreateConversationTranscriptOptions {
  readonly conversationId: string
  readonly chatStreamApi?: ChatStreamApi
}
type LiveTurnSlot =
  | { readonly kind: 'idle' }
  | { readonly kind: 'reserved'; readonly reservationNumber: number }
  | {
      readonly kind: 'streaming'
      readonly reservationNumber: number
      readonly chatTurn: ChatTurn
    }
interface ReservationOptions {
  readonly reservationNumber: number
}
interface StartHeldTurnOptions
  extends StartReservedTurnOptions, ReservationOptions {}
interface WriterOptions extends ReservationOptions {
  readonly assistantMessageId: string
}
interface AppendQuestionOptions extends StartHeldTurnOptions, WriterOptions {}
interface MessageChangeOptions {
  readonly change: (message: DoctorsMessage) => DoctorsMessage
}
const IDLE_SLOT: LiveTurnSlot = { kind: 'idle' }

/** Create an initially unloaded transcript that outlives every route displaying it.
 * @param options - Stable conversation identity and HTTP seam.
 * @returns The only authority for this conversation's messages and live work.
 */
export function createConversationTranscript(
  options: CreateConversationTranscriptOptions,
): ConversationTranscript {
  const title: Ref<string | null> = ref(null)
  const messages: Ref<DoctorsMessage[]> = ref([])
  const statusMessages: Ref<string[]> = ref([])
  const historyLoadState: Ref<ConversationHistoryLoadState> = ref('notLoaded')
  const isClosed: Ref<boolean> = ref(false)
  const liveTurnSlot: ShallowRef<LiveTurnSlot> = shallowRef(IDLE_SLOT)
  const openChatTurns: Set<ChatTurn> = new Set()
  const isAwaitingAnswer: ComputedRef<boolean> = computed<boolean>(
    (): boolean => liveTurnSlot.value.kind !== 'idle',
  )
  const isAcceptingQuestions: ComputedRef<boolean> = computed<boolean>(
    (): boolean =>
      !isClosed.value &&
      historyLoadState.value === 'loaded' &&
      !isAwaitingAnswer.value,
  )
  let heldFirstQuestion: string | null = null
  let messagesRevision: number = 0
  let titleRevision: number = 0
  let latestLoadNumber: number = 0
  let latestReservationNumber: number = 0

  /** Apply synchronous admission in closed/history/live order without awaiting. */

  function reserveTurn(): ReserveTurnResult {
    if (isClosed.value) return { kind: 'rejected', reason: 'transcriptClosed' }
    if (historyLoadState.value !== 'loaded')
      return { kind: 'rejected', reason: 'historyNotLoaded' }
    if (isAwaitingAnswer.value)
      return { kind: 'rejected', reason: 'turnInProgress' }
    latestReservationNumber += 1
    liveTurnSlot.value = {
      kind: 'reserved',
      reservationNumber: latestReservationNumber,
    }
    return {
      kind: 'reserved',
      reservation: createReservation({
        reservationNumber: latestReservationNumber,
      }),
    }
  }
  /** Bind a reservation to its slot number so stale callers cannot start work. */
  function createReservation(
    reservationOptions: ReservationOptions,
  ): ChatTurnReservation {
    /** Check that this reservation still owns the unstarted slot. */
    function isHeld(): boolean {
      return (
        liveTurnSlot.value.kind === 'reserved' &&
        liveTurnSlot.value.reservationNumber ===
          reservationOptions.reservationNumber
      )
    }
    /** Start only while this reservation is held; a stale reservation is cancelled. */
    async function start(
      startOptions: StartReservedTurnOptions,
    ): Promise<ReservedTurnResult> {
      if (!isHeld()) return { kind: 'cancelled' }
      let chatTurn: ChatTurn
      try {
        chatTurn = publishHeldTurn({ ...startOptions, ...reservationOptions })
      } catch {
        release()
        return { kind: 'startupFailed' }
      }
      try {
        startOptions.onPublished?.()
        return { kind: 'settled', outcome: await chatTurn.start() }
      } finally {
        openChatTurns.delete(chatTurn)
        release()
      }
    }
    /** Free only this held reservation, never a started or newer turn. */
    function release(): void {
      if (isHeld()) liveTurnSlot.value = IDLE_SLOT
    }
    return { isHeld, start, release }
  }
  /** Allocate the inert turn and complete pair before publishing live ownership. */
  function publishHeldTurn(startOptions: StartHeldTurnOptions): ChatTurn {
    const assistantMessageId: string = createLocalId({ prefix: 'assistant' })
    const chatTurn: ChatTurn = createChatTurn({
      chatTurnQuestion: {
        conversationId: options.conversationId,
        ...startOptions,
      },
      assistantMessageWriter: createAssistantMessageWriter({
        assistantMessageId,
        reservationNumber: startOptions.reservationNumber,
      }),
      chatStreamApi: options.chatStreamApi,
    })
    // Complete fallible construction before publishing the pair or live turn.
    appendQuestionAndPlaceholder({ ...startOptions, assistantMessageId })
    liveTurnSlot.value = {
      kind: 'streaming',
      reservationNumber: startOptions.reservationNumber,
      chatTurn,
    }
    openChatTurns.add(chatTurn)
    return chatTurn
  }
  /** Append both rows with separate attachment arrays and reset progress. */
  function appendQuestionAndPlaceholder(
    startOptions: AppendQuestionOptions,
  ): void {
    const ids: string[] = [...startOptions.conversationDocumentIds]
    messages.value = [
      ...messages.value,
      {
        id: createLocalId({ prefix: 'user' }),
        role: 'user',
        content: startOptions.question,
        status: 'completed',
        attachedDocumentIds: [...ids],
      },
      {
        id: startOptions.assistantMessageId,
        role: 'assistant',
        content: '',
        status: 'streaming',
        attachedDocumentIds: [...ids],
      },
    ]
    statusMessages.value = []
    messagesRevision += 1
  }
  /** Capture revisions before starting history I/O; refresh stays loaded. */
  function beginHistoryLoad(): HistoryLoadTicket {
    latestLoadNumber += 1
    if (historyLoadState.value !== 'loaded') historyLoadState.value = 'loading'
    return { loadNumber: latestLoadNumber, messagesRevision, titleRevision }
  }
  /** Reject closed or older history publication. */
  function isLoadTicketCurrent(ticketOptions: RejectHistoryOptions): boolean {
    return (
      !isClosed.value && ticketOptions.ticket.loadNumber === latestLoadNumber
    )
  }
  /** Publish only current history fields unchanged by local work. */
  function acceptHistory(
    acceptOptions: AcceptHistoryOptions,
  ): HistoryAcceptance {
    if (!isLoadTicketCurrent(acceptOptions)) return 'superseded'
    historyLoadState.value = 'loaded'
    if (acceptOptions.ticket.titleRevision === titleRevision)
      title.value = acceptOptions.title
    if (
      !isAwaitingAnswer.value &&
      acceptOptions.ticket.messagesRevision === messagesRevision
    )
      messages.value = acceptOptions.messages.map(copyHistoryMessage)
    return 'accepted'
  }
  /** Keep loaded history on refresh failure; mark first-load failure. */
  function rejectHistory(rejectOptions: RejectHistoryOptions): void {
    if (!isLoadTicketCurrent(rejectOptions)) return
    if (historyLoadState.value === 'loading') historyLoadState.value = 'failed'
  }
  /** Record local title authority so older loads cannot overwrite it. */
  function updateTitle(titleOptions: UpdateTitleOptions): void {
    if (isClosed.value) return
    title.value = titleOptions.title
    titleRevision += 1
  }
  /** Distinguish loaded empty titles from unknown ones. */
  function hasKnownEmptyTitle(): boolean {
    return (
      !isClosed.value &&
      historyLoadState.value === 'loaded' &&
      (title.value === null || title.value === '')
    )
  }
  /** Retain a nonempty first question until this transcript can admit it. */
  function holdFirstQuestion(questionOptions: HoldFirstQuestionOptions): void {
    if (!isClosed.value && questionOptions.question !== '')
      heldFirstQuestion = questionOptions.question
  }
  /** Consume the held question once and only when ready. */
  function takeHeldFirstQuestion(): string | null {
    if (!isAcceptingQuestions.value) return null
    const question: string | null = heldFirstQuestion
    heldFirstQuestion = null
    return question
  }
  /** Bind writes and settlement to one assistant message and reservation. */
  function createAssistantMessageWriter(
    writerOptions: WriterOptions,
  ): AssistantMessageWriter {
    /** Change only the bound message while the transcript remains open. */
    function changeAssistantMessage(changeOptions: MessageChangeOptions): void {
      if (isClosed.value) return
      messages.value = messages.value.map(
        (message: DoctorsMessage): DoctorsMessage =>
          message.id === writerOptions.assistantMessageId
            ? changeOptions.change(message)
            : message,
      )
    }
    /** Advance message revision and release only this turn’s slot. */
    function settleAssistantMessage(changeOptions: MessageChangeOptions): void {
      if (isClosed.value) return
      changeAssistantMessage(changeOptions)
      messagesRevision += 1
      freeLiveTurnSlotHeldBy(writerOptions)
    }
    return {
      addStatusMessage(statusOptions: AddStatusMessageOptions): void {
        if (!isClosed.value)
          statusMessages.value = [
            ...statusMessages.value,
            statusOptions.statusMessage,
          ]
      },
      appendAssistantMessageText(
        textOptions: AppendAssistantMessageTextOptions,
      ): void {
        changeAssistantMessage({
          change: (message: DoctorsMessage): DoctorsMessage => ({
            ...message,
            content: message.content + textOptions.text,
          }),
        })
      },
      markAssistantMessageCompleted(
        completedOptions: MarkAssistantMessageCompletedOptions,
      ): void {
        settleAssistantMessage({
          change: (message: DoctorsMessage): DoctorsMessage => ({
            ...message,
            content: completedOptions.response,
            status: 'completed',
          }),
        })
      },
      markAssistantMessageFailed(
        failedOptions: MarkAssistantMessageFailedOptions,
      ): void {
        settleAssistantMessage({
          change: (message: DoctorsMessage): DoctorsMessage => ({
            ...message,
            content: message.content || failedOptions.errorMessage,
            status: 'failed',
            ...failedOptions,
          }),
        })
      },
      markAssistantMessageInterrupted(): void {
        settleAssistantMessage({
          change: (message: DoctorsMessage): DoctorsMessage => ({
            ...message,
            status: 'interrupted',
          }),
        })
      },
    }
  }
  /** Copy accepted history, including nested collections, without retaining caller aliases. */
  function copyHistoryMessage(message: DoctorsMessage): DoctorsMessage {
    return {
      ...message,
      ...(message.attachedDocumentIds === undefined
        ? {}
        : {
            attachedDocumentIds: [...message.attachedDocumentIds],
          }),
      ...(message.citations === undefined
        ? {}
        : {
            citations: message.citations.map(
              (citation: DoctorsCitation): DoctorsCitation => ({ ...citation }),
            ),
          }),
    }
  }
  /** Leave a newer turn untouched when older work settles. */
  function freeLiveTurnSlotHeldBy(
    reservationOptions: ReservationOptions,
  ): void {
    const slot: LiveTurnSlot = liveTurnSlot.value
    if (
      slot.kind === 'streaming' &&
      slot.reservationNumber === reservationOptions.reservationNumber
    )
      liveTurnSlot.value = IDLE_SLOT
  }
  /** Release a reservation or synchronously interrupt the live turn. */
  function cancelLiveTurn(): void {
    const slot: LiveTurnSlot = liveTurnSlot.value
    if (slot.kind === 'reserved') liveTurnSlot.value = IDLE_SLOT
    if (slot.kind === 'streaming') slot.chatTurn.cancel()
  }
  /** Stop live work before closing writes, then abort every remaining body. */
  function close(): void {
    if (isClosed.value) return
    heldFirstQuestion = null
    cancelLiveTurn()
    isClosed.value = true
    openChatTurns.forEach((chatTurn: ChatTurn): void => chatTurn.cancel())
  }
  return {
    conversationId: options.conversationId,
    title: readonly(title),
    messages: readonly(messages),
    statusMessages: readonly(statusMessages),
    historyLoadState: readonly(historyLoadState),
    isClosed: readonly(isClosed),
    isAwaitingAnswer,
    isAcceptingQuestions,
    hasKnownEmptyTitle,
    beginHistoryLoad,
    acceptHistory,
    rejectHistory,
    updateTitle,
    holdFirstQuestion,
    takeHeldFirstQuestion,
    reserveTurn,
    close,
  }
}
