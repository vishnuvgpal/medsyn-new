export interface MedaskDoctorsFlags {
  emailPasswordAuth: boolean
  googleSignOn: boolean
  partnerCodeAccess: boolean
  chatPersistedHistory: boolean
  chatCitations: boolean
  chatSearch: boolean
  chatFeedback: boolean
  takeawayPanel: boolean
  patientManagement: boolean
  settings: boolean
  voiceInput: boolean
  composerAttachments: boolean
  phoneOtpAuth: boolean
}

export interface DoctorIdentity {
  id: string
  email: string
  full_name: string
  first_name: string
  country_code: string
  primary_specialty_code: string
  phone_number: string
  years_in_practice_bucket: string
  practice_setting: string
  medical_registration_number: string | null
  profile_completed: boolean
  access_granted: boolean
}

export interface DoctorSession {
  id: string
  expires_at: string
}

export interface DoctorProfileForm {
  full_name: string
  country_code: string
  primary_specialty_code: string
  phone_number?: string
  years_in_practice_bucket?: string
  practice_setting?: string
  medical_registration_number?: string
}

export interface DoctorAccessGrant {
  id: string
  grant_type: 'sponsored' | 'subscription' | 'coupon' | 'code_redemption'
  sponsor_name: string | null
  status: 'active'
  valid_until: string
}

export interface DoctorAuthResponse {
  doctor: DoctorIdentity
  session: DoctorSession
}

export interface DoctorSidebarSummary {
  doctor_name: string
  specialty_label: string
  location_label: string
  initials: string
}

export interface DoctorsStarterPrompt {
  id: string
  icon: 'info' | 'document' | 'bookmark' | 'check'
  title: string
  prompt: string
}

/** Accounting mode the backend reports. `off` means chats are unmetered and no accounting record exists. */
export type DoctorsAccountingEnforcementMode = 'off' | 'enforced'

/** The doctor's allocation state. `unmetered` pairs with mode `off`. */
export type DoctorsAllocationState =
  | 'unmetered'
  | 'allocated'
  | 'not_allocated'
  | 'inactive_subscription'
  | 'expired'

/**
 * The doctor's daily question usage plus their own accounting facts.
 *
 * The accounting fields are optional so payloads from before they existed still
 * parse. A null figure means it does not apply in that state. It is never a zero
 * allowance or a zero usage result.
 */
export interface DoctorsUsageSnapshot {
  used_percentage: number
  resets_at_label: string
  accounting_enforcement_mode?: DoctorsAccountingEnforcementMode
  allocation_state?: DoctorsAllocationState
  team_name?: string | null
  /** Negative means over limit; the UI reads is_over_limit instead of deciding it. */
  available_allocation_credits?: number | null
  doctor_credits_used?: number | null
  /** Charged turns where some calls were not measured. */
  partially_measured_usage_count?: number | null
  /** Turns with no usable usage report, so nothing was charged. */
  unmeasured_usage_count?: number | null
  /** Server-computed: true when the doctor's own balance is below zero. */
  is_over_limit?: boolean
}

export interface DoctorsCitation {
  tier: 1 | 2 | 3
  badge: string
  year: string
  title: string
  meta: string
}

export type DoctorsMessageStatus =
  'streaming' | 'completed' | 'interrupted' | 'failed'

export interface DoctorsMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  status?: DoctorsMessageStatus
  // Set only on a failed turn. errorCode is the upstream terminal code (e.g.
  // 'empty_model_response'); errorMessage is the safe server copy. Neither ever
  // carries model output, reasoning, or exception detail.
  errorCode?: string
  errorMessage?: string
  body_html?: string
  citations?: DoctorsCitation[]
  takeaway?: string | null
  attachedDocumentIds?: string[]
}

export type DoctorsDocumentStatus = 'uploading' | 'ready' | 'failed'

export interface DoctorsConversationDocument {
  id: string
  conversationId: string
  documentName: string
  documentType: string
  documentSizeInMb: number | null
  documentSizeInBytes: number | null
  createdAt: string
  updatedAt: string | null
  status: DoctorsDocumentStatus
  progress: number
  errorLabel: string | null
}

// .doc is deliberately excluded — see domains/conversation_document/dao.py::LEGACY_DOCUMENT_TYPES and §7.
export const CONVERSATION_DOCUMENT_ALLOWED_EXTENSIONS: readonly string[] = [
  'pdf',
  'docx',
  'txt',
  'md',
  'jpg',
  'jpeg',
  'png',
  'svg',
  'webp',
] as const

export const CONVERSATION_DOCUMENT_MAX_SIZE_MB: number = 50

export function formatDocumentSize(params: {
  documentSizeInBytes: number | null
}): string {
  if (params.documentSizeInBytes === null) {
    return '—'
  }
  return `${(params.documentSizeInBytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Carry original server creation authority into sidebar summaries; activity is separate. */
export interface DoctorsConversationSummary {
  id: string
  title: string
  last_message_preview: string | null
  /** Original server created_at; null means unavailable, never last activity. */
  createdAt: string | null
  updated_at: string
  is_patient_scoped: boolean
  patient_id: string | null
}

/** Identify the fixed creation-age sections rendered by the sidebar. */
export type DoctorsConversationHistoryGroupId = 'today' | 'thisWeek' | 'older'

/** Supply accessible creation metadata; rows do not calculate calendar dates. */
export interface DoctorsConversationHistoryDate {
  readonly label: string | null
  readonly dateTime: string | null
  readonly fullDateLabel: string
}

/** Project an existing summary into a dated row without duplicating the conversation domain. */
export interface DoctorsConversationHistoryRow {
  readonly conversation: DoctorsConversationSummary
  readonly historyDate: DoctorsConversationHistoryDate
}

/** Present a nonempty creation-ordered section of conversation history. */
export interface DoctorsConversationHistoryGroup {
  readonly id: DoctorsConversationHistoryGroupId
  readonly label: string
  readonly rows: readonly DoctorsConversationHistoryRow[]
}

/** Extend the existing summary with mock detail content without changing creation authority. */
export interface DoctorsConversationDetail extends DoctorsConversationSummary {
  question: string
  answer_text: string
  answer_html: string
  takeaway: string | null
  citations: DoctorsCitation[]
  usage_percentage: number
  starter_prompt_id: string | null
}

export type DoctorsSearchResult =
  | { type: 'chat'; id: string; title: string; meta: string }
  | {
      type: 'patient'
      id: string
      title: string
      meta: string
      initials: string
      avatar_tone: 'navy' | 'teal' | 'warm'
    }

export interface DoctorBootstrapResponse {
  doctor: DoctorIdentity
  access_grant: DoctorAccessGrant | null
  sidebar_summary: DoctorSidebarSummary
  usage: DoctorsUsageSnapshot
  starter_prompts: DoctorsStarterPrompt[]
  next_route: string
  /** On/off state per registered plugin; absent from older backends. */
  plugins?: Record<string, DoctorsPluginState>
}

/** What the doctors app learns about one plugin (27.b IP-3). */
export interface DoctorsPluginState {
  readonly enabled: boolean
}

export interface DoctorsToastAction {
  label: string
  run: () => void | Promise<void>
}

export interface DoctorsToast {
  id: number
  message: string
  /** 'error' marks something that did not work. Default 'success'. */
  tone?: 'success' | 'error'
  /** One button inside the toast, for example Retry. */
  action?: DoctorsToastAction
  /** A bold first line above the message. */
  title?: string
  /** Shows a close button, for toasts that stay a while. */
  isDismissible?: boolean
}

export interface DoctorsConfirmDialogState {
  title: string
  body: string
  confirm_label: string
  cancel_label: string
  danger: boolean
  on_confirm: () => void | Promise<void>
  on_cancel?: () => void
}

export interface DoctorSearchState {
  query: string
  focused_index: number
  results: DoctorsSearchResult[]
}

// ─── Backend API response shapes ────────────────────────────────────────────

export interface MedaskDoctorsApiTokenPair {
  access_token: string
  refresh_token: string
}

export interface MedaskDoctorsApiConversation {
  id: string
  doctor_id: string
  lattice_conversation_id: string | null
  title: string | null
  created_at: string | null
  updated_at: string | null
}

// POST /conversations returns CreateConversationResultDAO, which keys the new id
// as `conversation_id` (GET/list use `id`).
export interface MedaskDoctorsApiCreatedConversation {
  conversation_id: string
  lattice_conversation_id: string | null
  title: string | null
  created_at: string | null
}

export interface MedaskDoctorsApiMessage {
  id: string
  conversation_id: string
  role: 'user' | 'assistant'
  status: string
  request_id: string
  content: string
  lattice_message_id: string | null
  lattice_conversation_id: string | null
  model_name: string | null
  tokens_in: number | null
  tokens_out: number | null
  latency_ms: number | null
  error_code: string | null
  error_message: string | null
  structured_payload?: { conversation_document_ids?: string[] } | null
}

// Mirrors ConversationDocumentResponseDAO (§4.8) exactly — doctor_id, document_url
// and full_document_url never leave the server, so they are absent here (see §3).
export interface MedaskDoctorsApiConversationDocument {
  id: string
  conversation_id: string
  document_name: string
  document_type: string | null
  document_size_in_mb: number | null
  document_size_in_bytes: number | null
  created_at: string | null
  updated_at: string | null
}

export interface MedaskDoctorsApiProfile {
  id: string
  email: string
  full_name: string | null
  primary_specialty_code: string | null
  country_code: string | null
  phone_number: string | null
  years_in_practice_bucket: string | null
  practice_setting: string | null
  medical_registration_number: string | null
  status: string
}

export interface MedaskDoctorsApiAccessGrant {
  id: string
  grant_type: string
  access_code: string
  status: string
}

// ─── Named SSE event types ───────────────────────────────────────────────────
// Backend emits: event: status | delta | control
// control events carry a discriminated payload.type: completed | done | error

// A `status` frame has two live producers with different payload shapes: lattice
// relays `{type, message, state}`, while the MedAsk backend's attachment notice
// is `{status, conversation_document_count}` with no `type` key at all. Both are
// valid, so `type` is optional here — but when it IS present it must say
// `status`, which is what keeps `event: status` + `type: completed` invalid.
export interface MedaskDoctorsSseStatusPayload {
  type?: 'status'
  message?: string
  state?: string
  status?: string
}

export interface MedaskDoctorsSseDeltaPayload {
  type: 'delta'
  text: string
}

// Only `response` is validated at runtime and only `response` is read by the
// SPA. The remaining fields document the wire contract; they are optional
// because an unvalidated field is never narrowed into this shape.
export interface MedaskDoctorsSseControlCompletedData {
  response: string
  request_id?: string
  medask_conversation_id?: string
  medask_user_message_id?: string
  medask_assistant_message_id?: string
  lattice_conversation_id?: string
  lattice_user_message_id?: string | null
  lattice_assistant_message_id?: string | null
  model_name?: string | null
  tokens_in?: number | null
  tokens_out?: number | null
  latency_ms?: number | null
}

export interface MedaskDoctorsSseControlCompletedPayload {
  type: 'completed'
  data: MedaskDoctorsSseControlCompletedData
}

export interface MedaskDoctorsSseControlDonePayload {
  type: 'done'
  request_id: string
}

export interface MedaskDoctorsSseControlErrorPayload {
  type: 'error'
  request_id: string
  code: string
  message: string
}

export type MedaskDoctorsSseControlPayload =
  | MedaskDoctorsSseControlCompletedPayload
  | MedaskDoctorsSseControlDonePayload
  | MedaskDoctorsSseControlErrorPayload

export interface MedaskDoctorsParsedSseFrame {
  eventName: string | null
  payload: unknown
}

/** How one chat turn settled. Same words as the assistant message status. */
export type ChatTurnOutcome = 'completed' | 'failed' | 'interrupted'

/** One validated stream event, produced only by `ChatStreamFrameParser`. */
export type ChatTurnEvent =
  | { readonly kind: 'status'; readonly statusMessage: string }
  | { readonly kind: 'delta'; readonly text: string }
  | { readonly kind: 'completed'; readonly response: string }
  | {
      readonly kind: 'error'
      readonly errorCode: string
      readonly errorMessage: string
    }
  | { readonly kind: 'done' }

/** Reasons a transcript cannot admit a question. */
export type ChatTurnRejection =
  'turnInProgress' | 'historyNotLoaded' | 'transcriptClosed'
/** Whether authenticated chat work may start. */
export type ChatAccess = 'open' | 'closed'
/** Access failure also represents an obsolete sign-in ticket. */
export type ChatAccessRejection = 'chatAccessClosed'
/** Reasons a question changes no state. */
export type AskQuestionRejection =
  ChatTurnRejection | ChatAccessRejection | 'emptyQuestion'
/** Server history admission state; refreshes keep loaded state. */
export type ConversationHistoryLoadState =
  'notLoaded' | 'loading' | 'loaded' | 'failed'
/** Only the latest open transcript history load may publish. */
export type HistoryAcceptance = 'accepted' | 'superseded'
/** A reservation either starts one turn or is cancelled before sending. */
export type ReservedTurnResult =
  | { readonly kind: 'settled'; readonly outcome: ChatTurnOutcome }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'startupFailed' }
/** Public result of a question attempt. */
export type AskQuestionResult =
  | ReservedTurnResult
  | { readonly kind: 'rejected'; readonly reason: AskQuestionRejection }
/** Composer and follow-up intent, before attachment admission. */
export interface DoctorsQuestionPayload {
  readonly question: string
}
/** Citations contain primitive fields only. */
export type ReadonlyDoctorsCitation = Readonly<DoctorsCitation>
/** Deeply readonly message publication, explicitly resolvable by the SFC compiler. */
export interface ReadonlyDoctorsMessage {
  readonly id: string
  readonly role: 'user' | 'assistant'
  readonly content: string
  readonly status?: DoctorsMessageStatus
  readonly errorCode?: string
  readonly errorMessage?: string
  readonly body_html?: string
  readonly citations?: readonly ReadonlyDoctorsCitation[]
  readonly takeaway?: string | null
  readonly attachedDocumentIds?: readonly string[]
}

/** Code used when an upstream error frame omits its `code` field. */
export const MEDASK_DOCTORS_UNKNOWN_ERROR_CODE: string = 'unknown_error'

/** Copy shown when an upstream error frame omits a usable safe message. */
export const MEDASK_DOCTORS_UNKNOWN_ERROR_MESSAGE: string =
  'This answer could not be completed.'

/** Code recorded when the stream request itself is rejected (non-OK HTTP). */
export const MEDASK_DOCTORS_STREAM_REQUEST_FAILED_CODE: string =
  'stream_request_failed'

/** Code recorded when the browser transport fails mid-stream. */
export const MEDASK_DOCTORS_STREAM_TRANSPORT_ERROR_CODE: string =
  'stream_transport_error'

/**
 * Narrow an unknown value to a plain object, or reject it.
 *
 * Called by `ChatStreamFrameParser`'s payload guards,
 * `readMedaskDoctorsSseDeltaText`, `toMedaskDoctorsSseControlPayload` and
 * `toCompletedControlPayload` before any
 * field is read. An array is rejected too: an array has properties but is never
 * a frame payload, and treating it as one would silently read `undefined`.
 *
 * @param value - The parsed frame payload, still `unknown`.
 * @returns The value as a record, or `null` when it is not a plain object.
 */
function asRecordOrNull(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null
  }
  return value as Record<string, unknown>
}

/**
 * Read a value only when it is a string with something visible in it.
 *
 * Called by `toCompletedControlPayload` and `toErrorControlPayload`. It is the
 * browser-side mirror of the backend's terminal-success rule: whitespace is not
 * an answer, and a non-string is never coerced into one.
 *
 * @param value - The candidate field value, still `unknown`.
 * @returns The string, or `null` when it is blank or not a string.
 */
function readNonBlankString(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') {
    return null
  }
  return value
}

/**
 * Say whether a payload received on an `event: status` frame is really a status.
 *
 * Called by `ChatStreamFrameParser` before it records any
 * progress line. A payload that declares a different `type` is a mismatched
 * event/payload pair and is rejected.
 *
 * @param value - The parsed frame payload, still `unknown`.
 * @returns True when the payload may be read as a status payload.
 */
export function isMedaskDoctorsSseStatusPayload(
  value: unknown,
): value is MedaskDoctorsSseStatusPayload {
  const record: Record<string, unknown> | null = asRecordOrNull(value)
  if (record === null) {
    return false
  }
  return record.type === undefined || record.type === 'status'
}

/**
 * Read the append-only text carried by an `event: delta` frame.
 *
 * Called by `ChatStreamFrameParser`. Returns an empty string
 * for every payload that is not a well-formed delta — a mismatched `type`, a
 * missing or non-string `text`, or a non-object payload — so a malformed frame
 * can never append content.
 *
 * @param value - The parsed frame payload, still `unknown`.
 * @returns The delta text, or an empty string when there is none to render.
 */
export function readMedaskDoctorsSseDeltaText(value: unknown): string {
  const record: Record<string, unknown> | null = asRecordOrNull(value)
  if (record === null) {
    return ''
  }
  if (record.type !== 'delta') {
    return ''
  }
  return typeof record.text === 'string' ? record.text : ''
}

/**
 * Narrow a `completed` control payload, or reject it.
 *
 * Called by `toMedaskDoctorsSseControlPayload`. Returns `null` unless the
 * payload carries a `data.response` that is a non-blank string, so a blank or
 * malformed completion can never finalize a turn in the store.
 *
 * @param record - The control payload, already known to be an object.
 * @returns The narrowed completed payload, or `null` when it is unusable.
 */
function toCompletedControlPayload(
  record: Record<string, unknown>,
): MedaskDoctorsSseControlCompletedPayload | null {
  const data: Record<string, unknown> | null = asRecordOrNull(record.data)
  if (data === null) {
    return null
  }
  const response: string | null = readNonBlankString(data.response)
  if (response === null) {
    return null
  }
  return { type: 'completed', data: { response } }
}

/**
 * Narrow an `error` control payload, filling in safe defaults.
 *
 * Called by `toMedaskDoctorsSseControlPayload`. An error frame is never
 * dropped: a missing or non-string `code` or `message` is replaced with the
 * fallback constants, because an explicit upstream failure must still surface
 * as a failure rather than be rewritten later as an interruption.
 *
 * @param record - The control payload, already known to be an object.
 * @returns The narrowed error payload, always non-null.
 */
function toErrorControlPayload(
  record: Record<string, unknown>,
): MedaskDoctorsSseControlErrorPayload {
  return {
    type: 'error',
    request_id: typeof record.request_id === 'string' ? record.request_id : '',
    code: readNonBlankString(record.code) ?? MEDASK_DOCTORS_UNKNOWN_ERROR_CODE,
    message:
      readNonBlankString(record.message) ??
      MEDASK_DOCTORS_UNKNOWN_ERROR_MESSAGE,
  }
}

/**
 * Narrow an `event: control` payload onto the frozen control union.
 *
 * Called by `ChatStreamFrameParser` before it touches
 * the store. Returns `null` — never a cast — for a payload that is not an
 * object, declares an unknown control type, or claims `completed` without a
 * non-blank string response, so a malformed frame can never finalize a turn.
 * An `error` payload is always narrowed: a missing or non-string `code` or
 * `message` is replaced with the safe fallback constants rather than dropped,
 * because an explicit failure must still surface as a failure.
 *
 * @param value - The parsed frame payload, still `unknown`.
 * @returns The narrowed control payload, or `null` when the frame is invalid.
 */
export function toMedaskDoctorsSseControlPayload(
  value: unknown,
): MedaskDoctorsSseControlPayload | null {
  const record: Record<string, unknown> | null = asRecordOrNull(value)
  if (record === null) {
    return null
  }
  if (record.type === 'completed') {
    return toCompletedControlPayload(record)
  }
  if (record.type === 'error') {
    return toErrorControlPayload(record)
  }
  if (record.type === 'done') {
    return {
      type: 'done',
      request_id:
        typeof record.request_id === 'string' ? record.request_id : '',
    }
  }
  return null
}

// ─── Agent speed mode ────────────────────────────────────────────────────────

export type MedaskDoctorsAgentSpeedMode =
  'fast' | 'instant' | 'thinking' | 'professional' | 'researcher'

// Ordered shallowest to deepest — this is the order the composer renders.
export const MEDASK_DOCTORS_AGENT_SPEED_MODES: readonly MedaskDoctorsAgentSpeedMode[] =
  ['fast', 'instant', 'thinking', 'professional', 'researcher'] as const

export const MEDASK_DOCTORS_DEFAULT_AGENT_SPEED_MODE: MedaskDoctorsAgentSpeedMode =
  'instant'

export function isMedaskDoctorsAgentSpeedMode(
  value: unknown,
): value is MedaskDoctorsAgentSpeedMode {
  return (
    typeof value === 'string' &&
    (MEDASK_DOCTORS_AGENT_SPEED_MODES as readonly string[]).includes(value)
  )
}

/** One topic's section of a generated clinical summary. Carries no citations. */
export interface DoctorsClinicalSummarySection {
  readonly topic_id: string
  readonly title: string
  readonly body: string
  readonly safety: readonly string[]
}

/** One point a medical professional should review, listed under the note (27.a.6). */
export interface DoctorsSummaryReviewPoint {
  /** Topic the point belongs to; null for the conversation as a whole. */
  readonly topic_name: string | null
  /** Starts with "Missed covering:" or "To check:". */
  readonly text: string
}

/** Review points of one topic, in the order the checks listed them. */
export interface DoctorsSummaryReviewGroup {
  readonly topicName: string
  readonly texts: readonly string[]
}

/** Status of one summary generation, as the backend settles it. */
export type DoctorsClinicalSummaryStatus = 'pending' | 'ready' | 'failed'

/**
 * One generation of a conversation's clinical summary.
 *
 * Named `Clinical` to keep it distinct from `DoctorsConversationSummary`,
 * which is the sidebar list item for a conversation.
 */
export interface DoctorsClinicalSummary {
  readonly id: string
  readonly conversation_id: string
  readonly status: DoctorsClinicalSummaryStatus
  readonly sections: readonly DoctorsClinicalSummarySection[] | null
  readonly also_discussed: string | null
  readonly failure_reason: string | null
  readonly topic_count: number
  readonly exchange_count: number
  readonly review_points: readonly DoctorsSummaryReviewPoint[]
  readonly started_at: string | null
  readonly completed_at: string | null
  readonly created_at: string | null
}

/** Validated Google authentication decision; pending outcomes never carry tokens. */
export type GoogleSignInResult =
  | { readonly outcome: 'authenticated'; readonly access_token: string; readonly refresh_token: string }
  | { readonly outcome: 'password_required'; readonly email: string }
  | { readonly outcome: 'link_confirmation_required'; readonly email: string }

/** Public presentation state. Credentials remain private to the auth store. */
export type GoogleSignInStep =
  | { readonly kind: 'password'; readonly email: string }
  | { readonly kind: 'link_confirm'; readonly email: string }
  | { readonly kind: 'link_password'; readonly email: string }


/**
 * Search is split in two, one per side of the app. 'evidence' finds evidence
 * chats and never returns patient data. 'patients' finds patients only.
 */
export type DoctorsSearchMode = 'evidence' | 'patients'
