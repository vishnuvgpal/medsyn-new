import {
  computed,
  ref,
  readonly,
  shallowReactive,
  inject,
  hasInjectionContext,
  type Ref,
  type ComputedRef,
  type ShallowReactive,
} from 'vue'
import { medaskDoctorsChatApiKey } from '@/api/medaskDoctorsChatApi'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import { createLocalId } from '@/lib/localId'
import { createConversationTranscript } from '@/lib/conversationTranscript'
import type {
  ConversationTranscript,
  HistoryLoadTicket,
  ChatTurnReservation,
  ReserveTurnResult,
} from '@/lib/conversationTranscript'
import type {
  AskQuestionResult,
  ReservedTurnResult,
  ChatAccess,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
import { defineStore } from 'pinia'

import {
  parseCreatedAt,
  sortConversationsByCreatedAt,
} from '@/lib/medaskDoctorsConversationHistory'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import type {
  DoctorSidebarSummary,
  DoctorsConversationDocument,
  DoctorsConversationSummary,
  DoctorsMessage,
  DoctorsMessageStatus,
  DoctorsStarterPrompt,
  DoctorsUsageSnapshot,
  MedaskDoctorsAgentSpeedMode,
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiConversationDocument,
  MedaskDoctorsApiCreatedConversation,
  MedaskDoctorsApiMessage,
} from '@/types/medaskDoctors'
import {
  MEDASK_DOCTORS_DEFAULT_AGENT_SPEED_MODE,
  isMedaskDoctorsAgentSpeedMode,
} from '@/types/medaskDoctors'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

/** Conversation identity shared by selection and lookup operations. */
export interface ConversationIdOptions {
  readonly conversationId: string
}
/** Select synchronously from the route. */
export type SelectConversationOptions = ConversationIdOptions
/** Read admission or live status without creating a transcript. */
export type ConversationLookupOptions = ConversationIdOptions
/** Refresh history or documents without selecting. */
export type LoadConversationOptions = ConversationIdOptions
/** Close and delete a conversation. */
export type DeleteConversationOptions = ConversationIdOptions
/** Raw question; trimmed before admission. */
export interface AskQuestionOptions extends ConversationIdOptions {
  readonly question: string
}
/** First New chat question. */
export interface CreateConversationFromQuestionOptions {
  readonly question: string
}
/** Starter prompt identity. */
export interface CreateConversationFromPromptOptions {
  readonly promptId: string
}
/** Title backfill inputs. */
export type BackfillConversationTitleOptions = AskQuestionOptions
/** Explicit conversation title change. */
export interface RenameConversationOptions extends ConversationIdOptions {
  readonly title: string
}
/** Opaque proof of work begun in an open sign-in generation. */
export interface ChatAccessTicket {
  readonly signInGeneration: number
}
/** Revalidate work after every wait. */
export interface ChatAccessTicketOptions {
  readonly chatAccessTicket: ChatAccessTicket
}
/** Server-created identity; no selection side effect. */
export interface ConversationReference {
  readonly id: string
}
/** Creation may be refused when access closes during any wait. */
export type CreateConversationResult =
  | {
      readonly kind: 'created'
      readonly conversation: ConversationReference
      readonly chatAccessTicket: ChatAccessTicket
    }
  | { readonly kind: 'rejected'; readonly reason: 'chatAccessClosed' }
/** Document upload intent; batches retain their original ticket. */
export interface UploadConversationDocumentOptions extends ConversationIdOptions {
  readonly file: File
  readonly attachToComposer: boolean
  readonly chatAccessTicket?: ChatAccessTicket
}
/** One attach-first upload batch's origin. */
export interface UploadHandoffOptions
  extends ConversationIdOptions, ChatAccessTicketOptions {}
/** Read documents referenced by readonly message ids. */
export interface DocumentsForOptions {
  readonly conversationDocumentIds: readonly string[]
}
interface TranscriptOptions {
  readonly transcript: ConversationTranscript
}
interface TranscriptCurrencyOptions
  extends TranscriptOptions, ChatAccessTicketOptions {}
interface ConversationInSignInOptions
  extends ConversationIdOptions, ChatAccessTicketOptions {}
interface NewChatConversationOptions {
  readonly title: string
}
interface CreateServerConversationOptions
  extends NewChatConversationOptions, ChatAccessTicketOptions {}
interface CreatedConversationOptions extends ChatAccessTicketOptions {
  readonly created: MedaskDoctorsApiCreatedConversation
}
interface StartReservedTurnAfterUploadsOptions
  extends AskQuestionOptions, ChatAccessTicketOptions {
  readonly reservation: ChatTurnReservation
}
interface DocumentUploadLifecycle {
  readonly inFlightUploads: Set<Promise<void>>
  readonly countedUploads: Set<Promise<void>>
}
interface TrackedUploadOptions {
  readonly documentUploadLifecycle: DocumentUploadLifecycle
  readonly uploadPromise: Promise<void>
}
interface PerformConversationDocumentUploadOptions
  extends ConversationIdOptions, ChatAccessTicketOptions {
  readonly file: File
  readonly attachToComposer: boolean
  readonly placeholderId: string
}
/** Inputs for mapConversationDocument. */
interface MapConversationDocumentOptions {
  apiConversationDocument: MedaskDoctorsApiConversationDocument
}
/** Inputs for updateDocumentProgress. */
interface UpdateDocumentProgressOptions {
  placeholderId: string
  progress: number
}
/** Inputs for replaceLocalDocument. */
interface ReplaceLocalDocumentOptions {
  placeholderId: string
  conversationDocument: DoctorsConversationDocument
}
/** Inputs for markDocumentFailed. */
interface MarkDocumentFailedOptions {
  placeholderId: string
  errorLabel: string
}
/** Inputs for matchingPlaceholderId. */
interface MatchingPlaceholderIdOptions {
  conversationDocument: DoctorsConversationDocument
}
/** Inputs for reconcileConversationDocuments. */
interface ReconcileConversationDocumentsOptions {
  serverDocuments: DoctorsConversationDocument[]
}
/** Inputs for dropConversationDocument. */
interface DropConversationDocumentOptions {
  conversationDocumentId: string
}
/** Inputs for removeConversationDocument. */
interface RemoveConversationDocumentOptions {
  conversationId: string
  conversationDocumentId: string
}
/** Inputs for attachConversationDocument. */
interface AttachConversationDocumentOptions {
  conversationDocumentId: string
}
const CREATE_WHILE_CHAT_CLOSED: CreateConversationResult = {
  kind: 'rejected',
  reason: 'chatAccessClosed',
}
/** Create independent counters and waits for one sign-in. */
function createDocumentUploadLifecycle(): DocumentUploadLifecycle {
  return { inFlightUploads: new Set(), countedUploads: new Set() }
}

const CONVERSATION_TITLE_MAX_LENGTH: number = 120

const MEDASK_DOCTORS_STORAGE_KEYS = {
  agentSpeedMode: 'medask_doctors_agent_speed_mode',
} as const

interface SaveToStorageOptions<T> {
  readonly key: string
  readonly value: T
}
/** Persist one preference; unavailable storage never blocks chat. */
function saveToStorage<T>({ key, value }: SaveToStorageOptions<T>): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error: unknown) {
    console.warn('MedAsk: failed to save to localStorage:', error)
  }
}

function loadFromStorage<T>(key: string): T | null {
  try {
    const raw: string | null = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch (error: unknown) {
    console.warn('MedAsk: failed to load from localStorage:', error)
    return null
  }
}

function hydrateMedaskDoctorsAgentSpeedMode(): MedaskDoctorsAgentSpeedMode {
  const raw: unknown = loadFromStorage<unknown>(
    MEDASK_DOCTORS_STORAGE_KEYS.agentSpeedMode,
  )
  return isMedaskDoctorsAgentSpeedMode(raw)
    ? raw
    : MEDASK_DOCTORS_DEFAULT_AGENT_SPEED_MODE
}

function deriveConversationTitle(question: string): string {
  const normalized: string = question.replace(/\s+/g, ' ').trim()
  return normalized.slice(0, CONVERSATION_TITLE_MAX_LENGTH)
}

/** Map actual list/GET fields; the POST adapter supplies only these four source fields. */
type ConversationSummarySource = Pick<
  MedaskDoctorsApiConversation,
  'id' | 'title' | 'created_at' | 'updated_at'
>

/** Supply server fields to the store's summary boundary. */
interface MapConversationSummaryOptions {
  readonly conversation: ConversationSummarySource
}

/** Retain raw server creation during response admission; epoch activity is compatibility only. */
function mapConversationSummary({
  conversation,
}: MapConversationSummaryOptions): DoctorsConversationSummary {
  return {
    id: conversation.id,
    title: conversation.title ?? 'New conversation',
    last_message_preview: null,
    createdAt: conversation.created_at ?? null,
    updated_at: conversation.updated_at ?? new Date(0).toISOString(),
    is_patient_scoped: false,
    patient_id: null,
  }
}

/** Supply real POST fields without casting POST identity into GET identity. */
interface MapCreatedConversationSummaryOptions {
  readonly created: MedaskDoctorsApiCreatedConversation
}

/** Adapt successful creation to the existing summary boundary; POST supplies no activity field. */
function mapCreatedConversationSummary({
  created,
}: MapCreatedConversationSummaryOptions): DoctorsConversationSummary {
  return mapConversationSummary({
    conversation: {
      id: created.conversation_id,
      title: created.title,
      created_at: created.created_at,
      updated_at: null,
    },
  })
}

function mapMessageStatus(status: string): DoctorsMessageStatus {
  if (
    status === 'streaming' ||
    status === 'interrupted' ||
    status === 'failed'
  ) {
    return status
  }
  return 'completed'
}

function mapMessage(message: MedaskDoctorsApiMessage): DoctorsMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    status: mapMessageStatus(message.status),
    attachedDocumentIds:
      message.structured_payload?.conversation_document_ids ?? [],
  }
}

interface DocumentNameOptions {
  readonly documentName: string
}
function extensionOf(params: DocumentNameOptions): string {
  const parts: string[] = params.documentName.split('.')
  return parts.length > 1 ? (parts.pop() as string).toLowerCase() : ''
}

function mapConversationDocument(
  params: MapConversationDocumentOptions,
): DoctorsConversationDocument {
  const source: MedaskDoctorsApiConversationDocument =
    params.apiConversationDocument
  return {
    id: source.id,
    conversationId: source.conversation_id,
    documentName: source.document_name,
    documentType: source.document_type ?? '',
    documentSizeInMb: source.document_size_in_mb,
    documentSizeInBytes: source.document_size_in_bytes,
    createdAt: source.created_at ?? new Date().toISOString(),
    updatedAt: source.updated_at,
    status: 'ready',
    progress: 100,
    errorLabel: null,
  }
}

export const useMedaskDoctorsChatStore = defineStore(
  'medaskDoctorsChat',
  () => {
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()
    const chatApi: MedaskDoctorsChatApi = hasInjectionContext()
      ? inject(medaskDoctorsChatApiKey, medaskDoctorsApiClient)
      : medaskDoctorsApiClient
    const transcriptsByConversationId: ShallowReactive<
      Map<string, ConversationTranscript>
    > = shallowReactive(new Map<string, ConversationTranscript>())
    const chatAccess: Ref<ChatAccess> = ref<ChatAccess>('closed')
    let signInGeneration: number = 0
    const deletedConversationIds: Set<string> = new Set()
    const createdNewChatConversationId: Ref<string | null> = ref<string | null>(
      null,
    )
    const conversations: Ref<DoctorsConversationSummary[]> = ref<
      DoctorsConversationSummary[]
    >([])
    const usage: Ref<DoctorsUsageSnapshot | null> =
      ref<DoctorsUsageSnapshot | null>(null)
    const sidebarSummary: Ref<DoctorSidebarSummary | null> =
      ref<DoctorSidebarSummary | null>(null)
    const starterPrompts: Ref<DoctorsStarterPrompt[]> = ref<
      DoctorsStarterPrompt[]
    >([])
    const activeConversationId: Ref<string | null> = ref<string | null>(null)
    const activeTranscript: ComputedRef<ConversationTranscript | null> =
      computed<ConversationTranscript | null>(
        (): ConversationTranscript | null => {
          const transcript: ConversationTranscript | undefined =
            activeConversationId.value === null
              ? undefined
              : transcriptsByConversationId.get(activeConversationId.value)
          return transcript === undefined || transcript.isClosed.value
            ? null
            : transcript
        },
      )
    const activeConversationTitle: ComputedRef<string | null> = computed<
      string | null
    >((): string | null => activeTranscript.value?.title.value ?? null)
    const messages: ComputedRef<readonly ReadonlyDoctorsMessage[]> = computed<
      readonly ReadonlyDoctorsMessage[]
    >(
      (): readonly ReadonlyDoctorsMessage[] =>
        activeTranscript.value?.messages.value ?? Object.freeze([]),
    )
    const statusMessages: ComputedRef<readonly string[]> = computed<
      readonly string[]
    >(
      (): readonly string[] =>
        activeTranscript.value?.statusMessages.value ?? Object.freeze([]),
    )
    const isActiveConversationAwaitingAnswer: ComputedRef<boolean> =
      computed<boolean>(
        (): boolean => activeTranscript.value?.isAwaitingAnswer.value ?? false,
      )
    const isLoading: Ref<boolean> = ref<boolean>(false)
    const conversationDocuments: Ref<DoctorsConversationDocument[]> = ref<
      DoctorsConversationDocument[]
    >([])
    const pendingAttachmentIds: Ref<string[]> = ref<string[]>([])
    const isDocumentsPanelOpen: Ref<boolean> = ref<boolean>(false)
    // In-flight upload bookkeeping. uploadingDocumentCount drives the
    // hasUploadsInFlight gate (the composer disables send while it is non-zero);
    // The lifecycle retains uploads so the first admitted question waits instead of
    // consuming an empty pendingAttachmentIds — the race that sent a question to
    // the LLM with no document context even though a file was attached.
    const uploadingDocumentCount: Ref<number> = ref<number>(0)
    let documentUploadLifecycle: DocumentUploadLifecycle =
      createDocumentUploadLifecycle()
    const hasUploadsInFlight: ComputedRef<boolean> = computed<boolean>(
      (): boolean => uploadingDocumentCount.value > 0,
    )
    const inFlightConversationCreation: Ref<Promise<CreateConversationResult> | null> =
      ref<Promise<CreateConversationResult> | null>(null)
    const uploadHandoff: Ref<{
      conversationId: string
      completed: Map<string, DoctorsConversationDocument>
    } | null> = ref<{
      conversationId: string
      completed: Map<string, DoctorsConversationDocument>
    } | null>(null)

    // Agent speed mode — persisted to localStorage
    const agentSpeedMode: Ref<MedaskDoctorsAgentSpeedMode> =
      ref<MedaskDoctorsAgentSpeedMode>(hydrateMedaskDoctorsAgentSpeedMode())

    function setAgentSpeedMode(mode: MedaskDoctorsAgentSpeedMode): void {
      agentSpeedMode.value = mode
      saveToStorage({
        key: MEDASK_DOCTORS_STORAGE_KEYS.agentSpeedMode,
        value: mode,
      })
    }

    /** Open only after auth establishes a session; repeated calls preserve tickets. */
    function openChatAccess(): void {
      chatAccess.value = 'open'
    }
    /** Capture before starting work. @returns Null while closed, otherwise this sign-in's ticket. */
    function captureChatAccessTicket(): ChatAccessTicket | null {
      return chatAccess.value === 'closed' ? null : { signInGeneration }
    }
    /** Recheck after waits. @param options - Original work ticket. @returns Whether publication is still authorized. */
    function isChatAccessCurrent(options: ChatAccessTicketOptions): boolean {
      return (
        chatAccess.value === 'open' &&
        options.chatAccessTicket.signInGeneration === signInGeneration
      )
    }
    function getOrCreateTranscript(
      options: ConversationIdOptions,
    ): ConversationTranscript {
      const existing: ConversationTranscript | undefined =
        transcriptsByConversationId.get(options.conversationId)
      if (existing !== undefined) return existing
      const transcript: ConversationTranscript = createConversationTranscript({
        conversationId: options.conversationId,
        chatStreamApi: chatApi.chat,
      })
      transcriptsByConversationId.set(options.conversationId, transcript)
      return transcript
    }
    /** Choose presentation synchronously without stopping any turn. @param options - Route conversation. */
    function selectConversation(options: SelectConversationOptions): void {
      if (
        chatAccess.value === 'closed' ||
        deletedConversationIds.has(options.conversationId)
      )
        return
      getOrCreateTranscript(options)
      activeConversationId.value = options.conversationId
    }
    /** Read the transcript's admission decision without creating state. @param options - Composer conversation. @returns False when unavailable. */
    function isConversationAcceptingQuestions(
      options: ConversationLookupOptions,
    ): boolean {
      return (
        chatAccess.value === 'open' &&
        (transcriptsByConversationId.get(options.conversationId)
          ?.isAcceptingQuestions.value ??
          false)
      )
    }
    /** Tell the sidebar whether its conversation has a reserved or streaming turn.
     * @param options - Sidebar conversation ID.
     * @returns False for unknown transcripts; never creates state.
     */
    function isConversationAwaitingAnswer(
      options: ConversationLookupOptions,
    ): boolean {
      return (
        transcriptsByConversationId.get(options.conversationId)
          ?.isAwaitingAnswer.value ?? false
      )
    }
    /** Number of live conversations, including reservations; zero after sign-out. */
    const awaitingAnswerConversationCount: ComputedRef<number> =
      computed<number>(
        (): number =>
          [...transcriptsByConversationId.values()].filter(
            isTranscriptAwaitingAnswer,
          ).length,
      )
    /** Array predicate reading only the transcript's own live-turn decision. */
    function isTranscriptAwaitingAnswer(
      transcript: ConversationTranscript,
    ): boolean {
      return transcript.isAwaitingAnswer.value
    }
    /** Reserve immediately, then await uploads; never queue a rejected question.
     * @param options - Owning conversation and raw question.
     * @returns Rejection, cancellation or settled turn; never rejects.
     */
    async function askQuestion(
      options: AskQuestionOptions,
    ): Promise<AskQuestionResult> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null)
        return { kind: 'rejected', reason: 'chatAccessClosed' }
      const question: string = options.question.trim()
      if (question === '') return { kind: 'rejected', reason: 'emptyQuestion' }
      const transcript: ConversationTranscript | undefined =
        transcriptsByConversationId.get(options.conversationId)
      if (transcript === undefined)
        return { kind: 'rejected', reason: 'historyNotLoaded' }
      const admission: ReserveTurnResult = transcript.reserveTurn()
      if (admission.kind === 'rejected') return admission
      return startReservedTurnAfterUploads({
        ...options,
        question,
        reservation: admission.reservation,
        chatAccessTicket,
      })
    }
    async function startReservedTurnAfterUploads(
      options: StartReservedTurnAfterUploadsOptions,
    ): Promise<ReservedTurnResult> {
      try {
        await waitForDocumentUploads()
        if (!options.reservation.isHeld() || !isChatAccessCurrent(options))
          return { kind: 'cancelled' }
        const selection: string[] = pendingAttachmentIds.value
        const selectedConversationId: string | null = activeConversationId.value
        const conversationDocumentIds: string[] = selection.filter(
          (id: string): boolean =>
            conversationDocuments.value.some(
              (document: DoctorsConversationDocument): boolean =>
                document.id === id &&
                document.conversationId === options.conversationId,
            ),
        )
        return await options.reservation.start({
          question: options.question,
          agentSpeedMode: agentSpeedMode.value,
          conversationDocumentIds,
          onPublished: (): void => {
            if (!isChatAccessCurrent(options)) return
            // Never consume a replacement selection or another route's documents.
            if (
              activeConversationId.value === selectedConversationId &&
              pendingAttachmentIds.value === selection
            ) {
              pendingAttachmentIds.value = pendingAttachmentIds.value.filter(
                (id: string): boolean => !conversationDocumentIds.includes(id),
              )
            }
            void backfillConversationTitleFromQuestion(options)
          },
        })
      } finally {
        options.reservation.release()
      }
    }
    function isTranscriptCurrent(options: TranscriptCurrencyOptions): boolean {
      return (
        isChatAccessCurrent(options) &&
        transcriptsByConversationId.get(options.transcript.conversationId) ===
          options.transcript &&
        !deletedConversationIds.has(options.transcript.conversationId)
      )
    }
    function clearLoadingFlagWhenCurrent(
      options: ChatAccessTicketOptions,
    ): void {
      if (isChatAccessCurrent(options)) isLoading.value = false
    }
    /** Close access first, invalidate all old work, then synchronously erase doctor-specific chat state. */
    function resetForSignOut(): void {
      chatAccess.value = 'closed'
      signInGeneration += 1
      closeAllTranscripts()
      clearConversationState()
      clearDocumentState()
    }
    /** Close every transcript before clearing the shallow-reactive map. */
    function closeAllTranscripts(): void {
      transcriptsByConversationId.forEach(
        (transcript: ConversationTranscript): void => transcript.close(),
      )
      transcriptsByConversationId.clear()
    }
    /** Forget doctor-specific selection, sidebar data, deleted IDs and creation work. */
    function clearConversationState(): void {
      activeConversationId.value = null
      createdNewChatConversationId.value = null
      inFlightConversationCreation.value = null
      usage.value = null
      sidebarSummary.value = null
      conversations.value = []
      starterPrompts.value = []
      deletedConversationIds.clear()
      isLoading.value = false
    }
    /** Forget document rows, attachments and handoff; old uploads drain separately. */
    function clearDocumentState(): void {
      conversationDocuments.value = []
      pendingAttachmentIds.value = []
      uploadHandoff.value = null
      documentUploadLifecycle = createDocumentUploadLifecycle()
      updateUploadingDocumentCount()
    }
    /** Derive the composer gate from the current lifecycle’s counted uploads. */
    function updateUploadingDocumentCount(): void {
      uploadingDocumentCount.value = documentUploadLifecycle.countedUploads.size
    }
    /** Track the upload in its originating lifecycle before returning to callers. */
    function trackUpload(options: TrackedUploadOptions): void {
      options.documentUploadLifecycle.inFlightUploads.add(options.uploadPromise)
      options.documentUploadLifecycle.countedUploads.add(options.uploadPromise)
      updateUploadingDocumentCount()
    }
    /** Drain only the originating lifecycle; never change another sign-in’s count. */
    function untrackSettledUpload(options: TrackedUploadOptions): void {
      options.documentUploadLifecycle.inFlightUploads.delete(
        options.uploadPromise,
      )
      options.documentUploadLifecycle.countedUploads.delete(
        options.uploadPromise,
      )
      if (options.documentUploadLifecycle === documentUploadLifecycle)
        updateUploadingDocumentCount()
    }

    const sortedConversations: ComputedRef<DoctorsConversationSummary[]> =
      computed<DoctorsConversationSummary[]>((): DoctorsConversationSummary[] =>
        sortConversationsByCreatedAt(conversations.value),
      )

    async function hydrateStarterPrompts(
      prompts: DoctorsStarterPrompt[],
    ): Promise<void> {
      starterPrompts.value = prompts
    }

    /** Supply the existing page API with one sequential index. */
    interface ReadSummaryPageOptions {
      readonly page: number
    }
    /** Supply one page for first-seen identity deduplication without store publication. */
    interface AppendSummariesOptions {
      readonly summariesById: Map<string, DoctorsConversationSummary>
      readonly pageSummaries: readonly DoctorsConversationSummary[]
    }
    /** Supply page progress measurements to detect broken repeated full responses. */
    interface AssertPageProgressOptions {
      readonly pageLength: number
      readonly previousSize: number
      readonly currentSize: number
    }

    /** Read one existing list page; the collector owns completion and error propagation. */
    async function readConversationSummaryPage(
      options: ReadSummaryPageOptions,
    ): Promise<DoctorsConversationSummary[]> {
      const page: MedaskDoctorsApiConversation[] =
        await chatApi.conversations.list({
          page: options.page,
          per_page: 50,
        })
      return page.map(
        (
          conversation: MedaskDoctorsApiConversation,
        ): DoctorsConversationSummary =>
          mapConversationSummary({ conversation }),
      )
    }

    /** Keep only first-seen IDs across pages; no intermediate sidebar state is published. */
    function appendUnseenSummaries(options: AppendSummariesOptions): void {
      options.pageSummaries.forEach(
        (summary: DoctorsConversationSummary): void => {
          if (options.summariesById.has(summary.id)) return
          options.summariesById.set(summary.id, summary)
        },
      )
    }

    /** Reject repeated full pages rather than hang; short pages always terminate normally. */
    function assertPageProgress(options: AssertPageProgressOptions): void {
      if (options.pageLength < 50 || options.currentSize > options.previousSize)
        return
      throw new Error('Conversation history pagination made no progress.')
    }

    /**
     * Collect all pages for loadSidebar before global history ordering/publication.
     * @returns First-seen summaries, never a partial snapshot.
     * @throws API errors or no-progress error; loadSidebar releases its loading flag.
     */
    async function listAllConversationSummaries(
      options: ChatAccessTicketOptions,
    ): Promise<DoctorsConversationSummary[]> {
      const summariesById: Map<string, DoctorsConversationSummary> = new Map()
      for (let page: number = 1; ; page += 1) {
        const pageSummaries: DoctorsConversationSummary[] =
          await readConversationSummaryPage({
            page,
          })
        if (!isChatAccessCurrent(options)) return []
        const previousSize: number = summariesById.size
        appendUnseenSummaries({ summariesById, pageSummaries })
        assertPageProgress({
          pageLength: pageSummaries.length,
          previousSize,
          currentSize: summariesById.size,
        })
        if (pageSummaries.length < 50) return [...summariesById.values()]
      }
    }

    /** Provide current raw authority and a later response's creation value. */
    interface ResolveCreatedAtOptions {
      readonly existing: string | null | undefined
      readonly incoming: string | null | undefined
    }
    /** Supply existing summary-only fields and incoming server fields for admission. */
    interface ReconcileConversationSummaryOptions {
      readonly existing: DoctorsConversationSummary | undefined
      readonly incoming: DoctorsConversationSummary
    }
    /** Supply request-start membership to distinguish vanished rows from concurrent additions. */
    interface ReconcileSidebarOptions {
      readonly incomingSummaries: readonly DoctorsConversationSummary[]
      readonly initialConversationIds: ReadonlySet<string>
    }

    /** Preserve known original authority; unknown creation fills only from a valid server instant. */
    function resolveCreatedAt(options: ResolveCreatedAtOptions): string | null {
      if (parseCreatedAt(options.existing) !== null)
        return options.existing ?? null
      if (parseCreatedAt(options.incoming) !== null)
        return options.incoming ?? null
      return options.existing ?? options.incoming ?? null
    }

    /** Reconcile every server summary at admission without consulting activity or clock. */
    function reconcileConversationSummary(
      options: ReconcileConversationSummaryOptions,
    ): DoctorsConversationSummary {
      return {
        ...options.incoming,
        last_message_preview:
          options.existing?.last_message_preview ??
          options.incoming.last_message_preview,
        is_patient_scoped:
          options.existing?.is_patient_scoped ??
          options.incoming.is_patient_scoped,
        patient_id: options.existing?.patient_id ?? options.incoming.patient_id,
        createdAt: resolveCreatedAt({
          existing: options.existing?.createdAt,
          incoming: options.incoming.createdAt,
        }),
      }
    }

    /** Merge a complete successful list against current authority, not an outdated captured snapshot. */
    function reconcileSidebarSummaries(
      options: ReconcileSidebarOptions,
    ): DoctorsConversationSummary[] {
      const existingById: Map<string, DoctorsConversationSummary> = new Map(
        conversations.value.map(
          (
            summary: DoctorsConversationSummary,
          ): [string, DoctorsConversationSummary] => [summary.id, summary],
        ),
      )
      const incomingIds: Set<string> = new Set(
        options.incomingSummaries.map(
          (summary: DoctorsConversationSummary): string => summary.id,
        ),
      )
      const mapped: DoctorsConversationSummary[] =
        options.incomingSummaries.map(
          (incoming: DoctorsConversationSummary): DoctorsConversationSummary =>
            reconcileConversationSummary({
              existing: existingById.get(incoming.id),
              incoming,
            }),
        )
      return [
        ...mapped,
        ...conversations.value.filter(
          (summary: DoctorsConversationSummary): boolean =>
            !options.initialConversationIds.has(summary.id) &&
            !incomingIds.has(summary.id),
        ),
      ]
    }

    /** Publish history/usage/profile only after all requests succeed; propagate errors and release loading. */
    async function loadSidebar(): Promise<void> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null) return
      const initialConversationIds: ReadonlySet<string> = new Set(
        conversations.value.map(
          (summary: DoctorsConversationSummary): string => summary.id,
        ),
      )
      isLoading.value = true
      try {
        const [apiConversations, usageSnapshot, summary]: [
          DoctorsConversationSummary[],
          DoctorsUsageSnapshot,
          DoctorSidebarSummary,
        ] = await Promise.all([
          listAllConversationSummaries({ chatAccessTicket }),
          chatApi.doctorsMe.usage(),
          chatApi.doctorsMe.sidebarSummary(),
        ])
        if (!isChatAccessCurrent({ chatAccessTicket })) return
        conversations.value = reconcileSidebarSummaries({
          incomingSummaries: apiConversations.filter(
            (summary: DoctorsConversationSummary): boolean =>
              !deletedConversationIds.has(summary.id),
          ),
          initialConversationIds,
        })
        usage.value = usageSnapshot
        sidebarSummary.value = summary
      } finally {
        clearLoadingFlagWhenCurrent({ chatAccessTicket })
      }
    }

    /** Supply an admitted server summary without changing selection or messages. */
    interface UpsertSummaryOptions {
      readonly incoming: DoctorsConversationSummary
    }
    /** Supply a POST summary for unconditional restoration after the existing refresh. */
    interface RefreshSidebarAfterCreationOptions extends ChatAccessTicketOptions {
      readonly summary: DoctorsConversationSummary
    }

    /** Reconcile POST/GET by identity, retaining array position or appending an absent row. */
    function upsertConversationSummary(options: UpsertSummaryOptions): void {
      const existing: DoctorsConversationSummary | undefined =
        conversations.value.find(
          (summary: DoctorsConversationSummary): boolean =>
            summary.id === options.incoming.id,
        )
      const incoming: DoctorsConversationSummary = reconcileConversationSummary(
        {
          existing,
          incoming: options.incoming,
        },
      )
      if (existing === undefined) {
        conversations.value = [...conversations.value, incoming]
        return
      }
      conversations.value = conversations.value.map(
        (summary: DoctorsConversationSummary): DoctorsConversationSummary =>
          summary.id === incoming.id ? incoming : summary,
      )
    }

    /** Restore POST summary on success/failure/omission; refresh errors retain their existing rejection contract. */
    async function refreshSidebarAfterCreation(
      options: RefreshSidebarAfterCreationOptions,
    ): Promise<void> {
      try {
        await loadSidebar()
      } finally {
        if (
          isChatAccessCurrent(options) &&
          !deletedConversationIds.has(options.summary.id)
        )
          upsertConversationSummary({ incoming: options.summary })
      }
    }

    /** Load one transcript without changing the selected conversation.
     * @param options - Conversation whose history should refresh.
     * @throws The history request error; failed first loads can be retried.
     */
    async function loadConversation(
      options: LoadConversationOptions,
    ): Promise<void> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (
        chatAccessTicket === null ||
        deletedConversationIds.has(options.conversationId)
      )
        return
      const transcript: ConversationTranscript = getOrCreateTranscript(options)
      const ticket: HistoryLoadTicket = transcript.beginHistoryLoad()
      isLoading.value = true
      try {
        const [conversation, apiMessages]: [
          MedaskDoctorsApiConversation,
          MedaskDoctorsApiMessage[],
        ] = await Promise.all([
          chatApi.conversations.get(options.conversationId),
          chatApi.conversations.listMessages(options),
        ])
        if (!isTranscriptCurrent({ transcript, chatAccessTicket })) return
        if (
          transcript.acceptHistory({
            ticket,
            title: conversation.title,
            messages: apiMessages.map(mapMessage),
          }) === 'superseded'
        )
          return
        upsertConversationSummary({
          incoming: mapConversationSummary({
            conversation: { ...conversation, title: transcript.title.value },
          }),
        })
        sendHeldFirstQuestion({ transcript })
      } catch (error: unknown) {
        transcript.rejectHistory({ ticket })
        throw error
      } finally {
        clearLoadingFlagWhenCurrent({ chatAccessTicket })
      }
    }

    /** Start a fresh New chat visit without closing existing transcripts. */
    function beginNewChatLifecycle(): void {
      clearActiveConversation()
      createdNewChatConversationId.value = null
      conversationDocuments.value = []
      pendingAttachmentIds.value = []
      inFlightConversationCreation.value = null
      uploadHandoff.value = null
      documentUploadLifecycle.countedUploads.clear()
      updateUploadingDocumentCount()
    }

    /**
     * Wait for every document upload currently in flight to settle.
     *
     * Called by the send paths BEFORE consuming pendingAttachmentIds, so the
     * first question can never reach the stream endpoint with an empty
     * conversation_document_ids list while an attach-first upload is still in
     * the air. Failures do not reject here — uploadConversationDocument marks
     * the placeholder failed and swallows the error, so a settled set simply
     * means "nothing more will land in pendingAttachmentIds from this batch".
     */
    async function waitForDocumentUploads(): Promise<void> {
      await Promise.allSettled([...documentUploadLifecycle.inFlightUploads])
    }

    async function getOrCreateNewChatConversation(
      options: NewChatConversationOptions,
    ): Promise<CreateConversationResult> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null) return CREATE_WHILE_CHAT_CLOSED
      if (createdNewChatConversationId.value !== null)
        return {
          kind: 'created',
          conversation: { id: createdNewChatConversationId.value },
          chatAccessTicket,
        }
      const creation: Promise<CreateConversationResult> =
        inFlightConversationCreation.value ??
        createServerConversation({ ...options, chatAccessTicket })
      inFlightConversationCreation.value = creation
      return creation
    }
    /** Create once and clear only this creation’s in-flight slot. */
    function createServerConversation(
      options: CreateServerConversationOptions,
    ): Promise<CreateConversationResult> {
      const creation: Promise<CreateConversationResult> = chatApi.conversations
        .create(options.title ? { title: options.title } : {})
        .then(
          (
            created: MedaskDoctorsApiCreatedConversation,
          ): Promise<CreateConversationResult> =>
            addCreatedConversationToSidebar({
              created,
              chatAccessTicket: options.chatAccessTicket,
            }),
        )
        .finally((): void => {
          if (inFlightConversationCreation.value === creation)
            inFlightConversationCreation.value = null
        })
      return creation
    }
    /** Publish creation, refresh summaries, then recheck the creating sign-in. */
    async function addCreatedConversationToSidebar(
      options: CreatedConversationOptions,
    ): Promise<CreateConversationResult> {
      if (!isChatAccessCurrent(options)) return CREATE_WHILE_CHAT_CLOSED
      const conversationId: string = options.created.conversation_id
      createdNewChatConversationId.value = conversationId
      const summary: DoctorsConversationSummary = mapCreatedConversationSummary(
        { created: options.created },
      )
      upsertConversationSummary({ incoming: summary })
      await refreshSidebarAfterCreation({
        summary,
        chatAccessTicket: options.chatAccessTicket,
      })
      if (!isChatAccessCurrent(options)) return CREATE_WHILE_CHAT_CLOSED
      return {
        kind: 'created',
        conversation: { id: conversationId },
        chatAccessTicket: options.chatAccessTicket,
      }
    }
    /** Create or join this New chat visit's conversation without selecting it.
     * @returns Created conversation and sign-in ticket, or closed-access rejection.
     * @throws Conversation creation or sidebar refresh errors.
     */
    async function createConversationForUpload(): Promise<CreateConversationResult> {
      return getOrCreateNewChatConversation({ title: '' })
    }
    /** Hold the question with its created transcript, never a global pending slot.
     * @param options - Raw first question.
     * @returns Created conversation with current ticket, or access rejection.
     * @throws Creation/refresh errors.
     */
    async function createConversationFromQuestion(
      options: CreateConversationFromQuestionOptions,
    ): Promise<CreateConversationResult> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null) return CREATE_WHILE_CHAT_CLOSED
      const question: string = options.question.trim()
      const creation: CreateConversationResult =
        await getOrCreateNewChatConversation({
          title: deriveConversationTitle(question),
        })
      if (
        creation.kind === 'rejected' ||
        !isChatAccessCurrent({ chatAccessTicket })
      )
        return CREATE_WHILE_CHAT_CLOSED
      if (deletedConversationIds.has(creation.conversation.id))
        return CREATE_WHILE_CHAT_CLOSED
      const transcript: ConversationTranscript = getOrCreateTranscript({
        conversationId: creation.conversation.id,
      })
      transcript.holdFirstQuestion({ question })
      sendHeldFirstQuestion({ transcript })
      return {
        kind: 'created',
        conversation: creation.conversation,
        chatAccessTicket,
      }
    }
    /** Create from an existing starter prompt. @param options - Prompt id. @returns Creation result. @throws Creation errors. */
    async function createConversationFromPrompt(
      options: CreateConversationFromPromptOptions,
    ): Promise<CreateConversationResult> {
      const prompt: DoctorsStarterPrompt | undefined =
        starterPrompts.value.find(
          (item: DoctorsStarterPrompt): boolean => item.id === options.promptId,
        )
      return createConversationFromQuestion({ question: prompt?.prompt ?? '' })
    }
    /** Take and admit the transcript’s first question in the same tick, once. */
    function sendHeldFirstQuestion(options: TranscriptOptions): void {
      const question: string | null = options.transcript.takeHeldFirstQuestion()
      if (question !== null)
        void askQuestion({
          conversationId: options.transcript.conversationId,
          question,
        })
    }

    /**
     * Backfill the sidebar title from the first question when the conversation
     * was created without one.
     *
     * Attach-first creation (`createConversationForUpload`) reserves the
     * conversation with an EMPTY title — there is no question yet to derive one
     * from — so the sidebar falls back to "New conversation". When the first
     * question is later sent, the conversation already exists; the ONLY way to
     * give it the question-derived title is an explicit rename. Without this,
     * upload-created conversations stay "New conversation" forever even though
     * their first message is known.
     *
     * Guarded to run ONLY when the conversation has no title yet, so a
     * question-first conversation (title set at creation) and a doctor's manual
     * rename are never clobbered by a later question.
     */
    async function backfillConversationTitleFromQuestion(
      params: BackfillConversationTitleOptions,
    ): Promise<void> {
      if (
        !transcriptsByConversationId
          .get(params.conversationId)
          ?.hasKnownEmptyTitle()
      ) {
        return
      }
      const title: string = deriveConversationTitle(params.question)
      if (!title) {
        return
      }
      try {
        await renameConversation({
          conversationId: params.conversationId,
          title,
        })
      } catch (error: unknown) {
        // A title backfill must never break the send. The question still streams;
        // the sidebar keeps its fallback label until the next load.
        console.warn('MedAsk: conversation title backfill failed:', error)
      }
    }

    async function renameConversation(
      params: RenameConversationOptions,
    ): Promise<void> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null) return
      const updated: MedaskDoctorsApiConversation =
        await chatApi.conversations.rename({
          conversationId: params.conversationId,
          title: params.title,
        })
      if (
        !isChatAccessCurrent({ chatAccessTicket }) ||
        deletedConversationIds.has(params.conversationId)
      )
        return
      conversations.value = conversations.value.map(
        (
          conversation: DoctorsConversationSummary,
        ): DoctorsConversationSummary => {
          if (conversation.id !== params.conversationId) {
            return conversation
          }
          return reconcileConversationSummary({
            existing: conversation,
            incoming: mapConversationSummary({
              conversation: {
                ...updated,
                title: updated.title ?? params.title,
              },
            }),
          })
        },
      )
      transcriptsByConversationId
        .get(params.conversationId)
        ?.updateTitle({ title: updated.title ?? params.title })
    }

    /** Close before DELETE; other turns remain live. Failed delete reopens fresh history.
     * @param options - Conversation to delete.
     * @throws DELETE error after reopening local admission.
     */
    async function deleteConversation(
      options: DeleteConversationOptions,
    ): Promise<void> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null) return
      closeConversationForDelete(options)
      try {
        await chatApi.conversations.remove(options)
        removeDeletedConversation({ ...options, chatAccessTicket })
      } catch (error: unknown) {
        reopenConversationAfterFailedDelete({ ...options, chatAccessTicket })
        throw error
      }
    }
    /** Mark deleted and close the transcript before starting the DELETE request. */
    function closeConversationForDelete(options: ConversationIdOptions): void {
      deletedConversationIds.add(options.conversationId)
      transcriptsByConversationId.get(options.conversationId)?.close()
    }
    /** Publish successful deletion only for the original sign-in. */
    function removeDeletedConversation(
      options: ConversationInSignInOptions,
    ): void {
      if (!isChatAccessCurrent(options)) return
      conversations.value = conversations.value.filter(
        (conversation: DoctorsConversationSummary): boolean =>
          conversation.id !== options.conversationId,
      )
      transcriptsByConversationId.delete(options.conversationId)
      if (activeConversationId.value === options.conversationId)
        clearActiveConversation()
    }
    /** Replace the closed transcript; reload active history without reviving its turn. */
    function reopenConversationAfterFailedDelete(
      options: ConversationInSignInOptions,
    ): void {
      if (!isChatAccessCurrent(options)) return
      deletedConversationIds.delete(options.conversationId)
      transcriptsByConversationId.delete(options.conversationId)
      if (activeConversationId.value === options.conversationId)
        void loadConversation(options).catch((error: unknown): void =>
          console.warn('MedAsk: conversation reload failed:', error),
        )
    }
    /** Clear selection only; background answers continue. */
    function clearActiveConversation(): void {
      activeConversationId.value = null
    }

    // ─── Conversation documents (feature 44) ────────────────────────────────────

    function updateDocumentProgress(
      params: UpdateDocumentProgressOptions,
    ): void {
      const entry: DoctorsConversationDocument | undefined =
        conversationDocuments.value.find(
          (candidate: DoctorsConversationDocument): boolean =>
            candidate.id === params.placeholderId,
        )
      if (!entry) {
        return
      }
      entry.progress = params.progress
    }

    function replaceLocalDocument(params: ReplaceLocalDocumentOptions): void {
      const index: number = conversationDocuments.value.findIndex(
        (candidate: DoctorsConversationDocument): boolean =>
          candidate.id === params.placeholderId,
      )
      if (index === -1) {
        return
      }
      conversationDocuments.value.splice(index, 1, params.conversationDocument)
    }

    function markDocumentFailed(params: MarkDocumentFailedOptions): void {
      const entry: DoctorsConversationDocument | undefined =
        conversationDocuments.value.find(
          (candidate: DoctorsConversationDocument): boolean =>
            candidate.id === params.placeholderId,
        )
      if (!entry) {
        return
      }
      entry.status = 'failed'
      entry.errorLabel = params.errorLabel
    }

    function beginUploadHandoff(params: UploadHandoffOptions): void {
      if (!isChatAccessCurrent(params)) return
      uploadHandoff.value = {
        conversationId: params.conversationId,
        completed: new Map<string, DoctorsConversationDocument>(),
      }
    }

    function endUploadHandoff(params: UploadHandoffOptions): void {
      if (!isChatAccessCurrent(params)) return
      if (uploadHandoff.value?.conversationId === params.conversationId) {
        uploadHandoff.value = null
      }
    }

    function matchingPlaceholderId(
      params: MatchingPlaceholderIdOptions,
    ): string | null {
      const completedPlaceholder: string | undefined = Array.from(
        uploadHandoff.value?.completed.entries() ?? [],
      ).find(
        ([, completed]: [string, DoctorsConversationDocument]): boolean => {
          return completed.id === params.conversationDocument.id
        },
      )?.[0]
      if (completedPlaceholder) {
        return completedPlaceholder
      }
      const placeholder: DoctorsConversationDocument | undefined =
        conversationDocuments.value.find(
          (candidate: DoctorsConversationDocument): boolean =>
            (candidate.status === 'uploading' ||
              candidate.status === 'failed') &&
            candidate.documentName ===
              params.conversationDocument.documentName &&
            candidate.documentSizeInBytes ===
              params.conversationDocument.documentSizeInBytes,
        )
      return placeholder?.id ?? null
    }

    function reconcileConversationDocuments(
      params: ReconcileConversationDocumentsOptions,
    ): void {
      const serverDocumentIds: Set<string> = new Set<string>()
      const unmatchedServerDocuments: DoctorsConversationDocument[] = []
      for (const serverDocument of params.serverDocuments) {
        const placeholderId: string | null = matchingPlaceholderId({
          conversationDocument: serverDocument,
        })
        if (placeholderId) {
          replaceLocalDocument({
            placeholderId,
            conversationDocument: serverDocument,
          })
          serverDocumentIds.add(serverDocument.id)
          continue
        }
        unmatchedServerDocuments.push(serverDocument)
      }
      const localDocuments: DoctorsConversationDocument[] =
        conversationDocuments.value.filter(
          (candidate: DoctorsConversationDocument): boolean =>
            candidate.status === 'uploading' ||
            candidate.status === 'failed' ||
            serverDocumentIds.has(candidate.id),
        )
      conversationDocuments.value = [
        ...localDocuments,
        ...unmatchedServerDocuments,
      ]
    }

    async function loadConversationDocuments(
      params: LoadConversationOptions,
    ): Promise<void> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null) return
      const apiDocuments: MedaskDoctorsApiConversationDocument[] =
        await chatApi.conversationDocuments.list(params)
      if (!isChatAccessCurrent({ chatAccessTicket })) return
      const serverDocuments: DoctorsConversationDocument[] = apiDocuments.map(
        (
          apiConversationDocument: MedaskDoctorsApiConversationDocument,
        ): DoctorsConversationDocument =>
          mapConversationDocument({ apiConversationDocument }),
      )
      if (uploadHandoff.value?.conversationId === params.conversationId) {
        reconcileConversationDocuments({ serverDocuments })
        return
      }
      conversationDocuments.value = serverDocuments
    }

    // Every completed upload attaches to the next turn. Uploading a document
    // INTO this conversation and then asking about it must send that document —
    // the composer and the panel dropzone are equivalent here. The original
    // attachToComposer:false-for-panel split is why a sidebar upload left
    // pendingAttachmentIds empty and the stream shipped conversation_document_ids:
    // []. attachToComposer still distinguishes the entry point for callers that
    // care, but it no longer withholds the attach.
    async function uploadConversationDocument(
      params: UploadConversationDocumentOptions,
    ): Promise<void> {
      const chatAccessTicket: ChatAccessTicket | null =
        params.chatAccessTicket ?? captureChatAccessTicket()
      if (
        chatAccessTicket === null ||
        !isChatAccessCurrent({ chatAccessTicket })
      )
        return
      // A ConversationDocument is owned by a conversation row that must already
      // exist server-side. On the empty/new-conversation view there is no id yet
      // (mounters pass ''), so the upload would target /conversations//documents
      // and 405. Guard here — the single choke point for every upload entry
      // point — instead of firing a malformed request.
      if (!params.conversationId) {
        uiStore.showToast({
          message:
            'Conversation is still being created — try again in a moment',
        })
        return
      }
      const placeholderId: string = createLocalId({
        prefix: 'conversation-document',
      })
      conversationDocuments.value.push({
        id: placeholderId,
        conversationId: params.conversationId,
        documentName: params.file.name,
        documentType: extensionOf({ documentName: params.file.name }),
        documentSizeInMb: null,
        documentSizeInBytes: params.file.size,
        createdAt: new Date().toISOString(),
        updatedAt: null,
        status: 'uploading',
        progress: 0,
        errorLabel: null,
      })
      const lifecycleAtStart: DocumentUploadLifecycle = documentUploadLifecycle
      const uploadPromise: Promise<void> = performConversationDocumentUpload({
        conversationId: params.conversationId,
        file: params.file,
        attachToComposer: params.attachToComposer,
        placeholderId,
        chatAccessTicket,
      }).finally((): void =>
        untrackSettledUpload({
          documentUploadLifecycle: lifecycleAtStart,
          uploadPromise,
        }),
      )
      trackUpload({ documentUploadLifecycle: lifecycleAtStart, uploadPromise })
      return uploadPromise
    }

    /** Upload with ticket-guarded progress and completion; failures mark only current placeholders. */

    async function performConversationDocumentUpload(
      params: PerformConversationDocumentUploadOptions,
    ): Promise<void> {
      try {
        const created: MedaskDoctorsApiConversationDocument =
          await chatApi.conversationDocuments.upload({
            conversationId: params.conversationId,
            file: params.file,
            onProgress: (percent: number): void => {
              if (!isChatAccessCurrent(params)) return
              updateDocumentProgress({
                placeholderId: params.placeholderId,
                progress: percent,
              })
            },
          })
        if (!isChatAccessCurrent(params)) return
        const conversationDocument: DoctorsConversationDocument =
          mapConversationDocument({
            apiConversationDocument: created,
          })
        replaceLocalDocument({
          placeholderId: params.placeholderId,
          conversationDocument,
        })
        if (uploadHandoff.value?.conversationId === params.conversationId) {
          uploadHandoff.value.completed.set(
            params.placeholderId,
            conversationDocument,
          )
        }
        // Attach on completion regardless of entry point (see the action's
        // docblock). Deduped — a card click before completion would have added
        // the placeholder id, not the real id, so no double-push is possible.
        if (!pendingAttachmentIds.value.includes(created.id)) {
          pendingAttachmentIds.value.push(created.id)
        }
      } catch (error: unknown) {
        if (!isChatAccessCurrent(params)) return
        markDocumentFailed({
          placeholderId: params.placeholderId,
          errorLabel:
            error instanceof Error
              ? error.message
              : 'Upload failed — try again',
        })
      }
    }

    function consumePendingAttachmentIds(): string[] {
      const ids: string[] = [...pendingAttachmentIds.value]
      pendingAttachmentIds.value = []
      return ids
    }

    function dropConversationDocument(
      params: DropConversationDocumentOptions,
    ): void {
      conversationDocuments.value = conversationDocuments.value.filter(
        (candidate: DoctorsConversationDocument): boolean =>
          candidate.id !== params.conversationDocumentId,
      )
      pendingAttachmentIds.value = pendingAttachmentIds.value.filter(
        (id: string): boolean => id !== params.conversationDocumentId,
      )
    }

    async function removeConversationDocument(
      params: RemoveConversationDocumentOptions,
    ): Promise<void> {
      const chatAccessTicket: ChatAccessTicket | null =
        captureChatAccessTicket()
      if (chatAccessTicket === null) return
      const entry: DoctorsConversationDocument | undefined =
        conversationDocuments.value.find(
          (candidate: DoctorsConversationDocument): boolean =>
            candidate.id === params.conversationDocumentId,
        )
      if (entry && entry.status === 'failed') {
        dropConversationDocument({
          conversationDocumentId: params.conversationDocumentId,
        })
        return
      }
      await chatApi.conversationDocuments.remove(params)
      if (!isChatAccessCurrent({ chatAccessTicket })) return
      dropConversationDocument({
        conversationDocumentId: params.conversationDocumentId,
      })
    }

    function attachConversationDocument(
      params: AttachConversationDocumentOptions,
    ): void {
      if (pendingAttachmentIds.value.includes(params.conversationDocumentId)) {
        return
      }
      pendingAttachmentIds.value.push(params.conversationDocumentId)
    }

    function toggleDocumentsPanel(): void {
      isDocumentsPanelOpen.value = !isDocumentsPanelOpen.value
    }

    function documentsFor(
      params: DocumentsForOptions,
    ): DoctorsConversationDocument[] {
      return params.conversationDocumentIds
        .map((id: string): DoctorsConversationDocument | undefined =>
          conversationDocuments.value.find(
            (candidate: DoctorsConversationDocument): boolean =>
              candidate.id === id,
          ),
        )
        .filter(
          (
            candidate: DoctorsConversationDocument | undefined,
          ): candidate is DoctorsConversationDocument =>
            candidate !== undefined,
        )
    }

    return {
      chatAccess: readonly(chatAccess),
      openChatAccess,
      captureChatAccessTicket,
      isChatAccessCurrent,
      resetForSignOut,
      selectConversation,
      isConversationAcceptingQuestions,
      isConversationAwaitingAnswer,
      awaitingAnswerConversationCount,
      askQuestion,
      isActiveConversationAwaitingAnswer,
      conversations,
      usage,
      sidebarSummary,
      starterPrompts,
      activeConversationId,
      activeConversationTitle,
      messages,
      isLoading,
      agentSpeedMode,
      setAgentSpeedMode,
      statusMessages,
      sortedConversations,
      hydrateStarterPrompts,
      loadSidebar,
      loadConversation,
      beginNewChatLifecycle,
      createConversationForUpload,
      createConversationFromQuestion,
      createConversationFromPrompt,
      backfillConversationTitleFromQuestion,
      conversationDocuments,
      pendingAttachmentIds,
      isDocumentsPanelOpen,
      uploadingDocumentCount: readonly(uploadingDocumentCount),
      hasUploadsInFlight,
      waitForDocumentUploads,
      loadConversationDocuments,
      uploadHandoff: readonly(uploadHandoff),
      beginUploadHandoff,
      endUploadHandoff,
      uploadConversationDocument,
      removeConversationDocument,
      attachConversationDocument,
      consumePendingAttachmentIds,
      toggleDocumentsPanel,
      documentsFor,
      renameConversation,
      deleteConversation,
      clearActiveConversation,
    }
  },
)
