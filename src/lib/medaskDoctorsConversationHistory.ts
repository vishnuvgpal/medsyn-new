import type {
  DoctorsConversationSummary,
  DoctorsConversationHistoryDate,
  DoctorsConversationHistoryGroup,
  DoctorsConversationHistoryGroupId,
  DoctorsConversationHistoryRow,
} from '@/types/medaskDoctors'

/** Pair original summaries with parsed instants for one shared ordering pass. */
interface DatedConversation {
  readonly conversation: DoctorsConversationSummary
  readonly createdAt: Date | null
}

/** Supply immutable decorated summaries to the comparator. */
interface CompareConversationsOptions {
  readonly left: DatedConversation
  readonly right: DatedConversation
}

/** Decorate each input once; sorting never mutates its original summary. */
function dateConversation(conversation: DoctorsConversationSummary): DatedConversation {
  return { conversation, createdAt: parseCreatedAt(conversation.createdAt) }
}

/** Resolve creation ties by code-unit identity, independent of locale and arrival order. */
function compareConversationIds(options: CompareConversationsOptions): number {
  const leftId: string = options.left.conversation.id
  const rightId: string = options.right.conversation.id
  if (leftId === rightId) return 0
  return leftId < rightId ? -1 : 1
}

/** Order real creation instants descending and unknowns last; activity never participates. */
function compareDatedConversations(options: CompareConversationsOptions): number {
  const leftTime: number = options.left.createdAt?.getTime() ?? -Infinity
  const rightTime: number = options.right.createdAt?.getTime() ?? -Infinity
  if (leftTime === rightTime) return compareConversationIds(options)
  return leftTime > rightTime ? -1 : 1
}

/** Sort a decorated copy for flat/group projections; source arrays remain unchanged. */
function sortDatedConversations(
  conversations: readonly DoctorsConversationSummary[],
): DatedConversation[] {
  return conversations
    .map(dateConversation)
    .sort((left: DatedConversation, right: DatedConversation): number =>
      compareDatedConversations({ left, right }),
    )
}

/**
 * Project the store's compatibility getter into deterministic original-creation order.
 * @param conversations - Existing summaries; null/invalid creation is unknown.
 * @returns A new array, actual creation descending then code-unit identity ties; no side effects.
 */
export function sortConversationsByCreatedAt(
  conversations: readonly DoctorsConversationSummary[],
): DoctorsConversationSummary[] {
  return sortDatedConversations(conversations).map(
    (item: DatedConversation): DoctorsConversationSummary => item.conversation,
  )
}

/** Supply summaries and a valid clock instant to the pure presentation policy. */
interface GroupConversationHistoryOptions {
  readonly conversations: readonly DoctorsConversationSummary[]
  readonly now: Date
}
/** Supply validated creation and local calendar reference for labels and age. */
interface CreationPresentationOptions {
  readonly createdAt: Date
  readonly now: Date
}

/** Represent local civil days on a UTC arithmetic axis; DST hours do not affect age. */
function localDayOrdinal(date: Date): number {
  const civilDay: Date = new Date(0)
  civilDay.setUTCHours(0, 0, 0, 0)
  civilDay.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate())
  return civilDay.getTime() / 86_400_000
}

/** Clamp future dates for presentation only; original instants still control ordering. */
function creationAge(options: CreationPresentationOptions): number {
  return Math.max(0, localDayOrdinal(options.now) - localDayOrdinal(options.createdAt))
}

/** Format local day/month for Older labels and full metadata after strict validation. */
function dayMonth(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Use calendar year, not elapsed 365 days, when Older dates require a year. */
function olderDateLabel(options: CreationPresentationOptions): string {
  const label: string = dayMonth(options.createdAt)
  return options.createdAt.getFullYear() === options.now.getFullYear()
    ? label
    : `${label}/${String(options.createdAt.getFullYear()).padStart(4, '0')}`
}

/** Select visible age copy for validated dates; Today/future has no visible date. */
function visibleDateLabel(options: CreationPresentationOptions): string | null {
  const age: number = creationAge(options)
  if (age === 0) return null
  if (age <= 7) return `${age} ${age === 1 ? 'day' : 'days'} ago`
  return olderDateLabel(options)
}

/** Supply a decorated row and clock to the local presentation helpers. */
interface BuildHistoryRowOptions {
  readonly datedConversation: DatedConversation
  readonly now: Date
}
/** Supply one fixed section to the nonempty group builder. */
interface BuildHistoryGroupOptions {
  readonly id: DoctorsConversationHistoryGroupId
  readonly datedConversations: readonly DatedConversation[]
  readonly now: Date
}
const GROUP_ORDER: readonly DoctorsConversationHistoryGroupId[] = ['today', 'thisWeek', 'older']
const GROUP_LABELS: Readonly<Record<DoctorsConversationHistoryGroupId, string>> = {
  today: 'Today',
  thisWeek: 'This week',
  older: 'Older',
}

/** Select the fixed age section; unknown values always belong to Older. */
function conversationGroup(options: BuildHistoryRowOptions): DoctorsConversationHistoryGroupId {
  const createdAt: Date | null = options.datedConversation.createdAt
  if (createdAt === null) return 'older'
  const age: number = creationAge({ createdAt, now: options.now })
  if (age === 0) return 'today'
  return age <= 7 ? 'thisWeek' : 'older'
}

/** Expose full local creation time and zone for every valid row, including hidden Today metadata. */
function fullDateLabel(date: Date): string {
  const time: string = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  })
  return `Created ${dayMonth(date)}/${String(date.getFullYear()).padStart(4, '0')} ${time}`
}

/** Build date metadata without inventing machine-readable values for unknown dates. */
function buildHistoryDate(options: BuildHistoryRowOptions): DoctorsConversationHistoryDate {
  const createdAt: Date | null = options.datedConversation.createdAt
  if (createdAt === null)
    return {
      label: 'Date unavailable',
      dateTime: null,
      fullDateLabel: 'Date unavailable',
    }
  return {
    label: visibleDateLabel({ createdAt, now: options.now }),
    dateTime: createdAt.toISOString(),
    fullDateLabel: fullDateLabel(createdAt),
  }
}

/** Build one section after shared sorting; summaries remain original objects. */
function buildHistoryGroup(options: BuildHistoryGroupOptions): DoctorsConversationHistoryGroup {
  const rows: DoctorsConversationHistoryRow[] = options.datedConversations
    .filter(
      (datedConversation: DatedConversation): boolean =>
        conversationGroup({ datedConversation, now: options.now }) === options.id,
    )
    .map((datedConversation: DatedConversation): DoctorsConversationHistoryRow => ({
      conversation: datedConversation.conversation,
      historyDate: buildHistoryDate({ datedConversation, now: options.now }),
    }))
  return { id: options.id, label: GROUP_LABELS[options.id], rows }
}

/**
 * Build nonempty sidebar groups for the mounted clock or deterministic policy callers.
 * @param options - Existing summaries and a valid current Date; no activity input.
 * @returns Today, This week, Older with ready accessible metadata; no mutation or effects.
 */
export function groupConversationHistory(
  options: GroupConversationHistoryOptions,
): DoctorsConversationHistoryGroup[] {
  const datedConversations: DatedConversation[] = sortDatedConversations(options.conversations)
  return GROUP_ORDER.map((id: DoctorsConversationHistoryGroupId): DoctorsConversationHistoryGroup =>
    buildHistoryGroup({ id, datedConversations, now: options.now }),
  ).filter((group: DoctorsConversationHistoryGroup): boolean => group.rows.length > 0)
}

const ISO_INSTANT: RegExp =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/

/** Reject impossible zone offsets before the parser accepts a server instant. */
function hasValidOffset(offset: string): boolean {
  if (offset === 'Z') return true
  return Number(offset.slice(1, 3)) <= 23 && Number(offset.slice(4, 6)) <= 59
}

/** Validate server civil/time fields before native Date can normalize impossible dates. */
function hasValidIsoFields(parts: RegExpMatchArray): boolean {
  const year: number = Number(parts[1])
  const month: number = Number(parts[2])
  const day: number = Number(parts[3])
  const probe: Date = new Date(0)
  probe.setUTCFullYear(year, month - 1, day)
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day &&
    Number(parts[4]) < 24 &&
    Number(parts[5]) < 60 &&
    Number(parts[6]) < 60 &&
    hasValidOffset(parts[7] ?? '')
  )
}

/**
 * Parse original server creation values for history projection and store reconciliation.
 * @param value - Untrusted creation timestamp, never activity.
 * @returns A finite explicit-zone instant or null; malformed inputs never throw.
 */
export function parseCreatedAt(value: unknown): Date | null {
  if (typeof value !== 'string') return null
  const parts: RegExpMatchArray | null = value.match(ISO_INSTANT)
  if (parts === null || !hasValidIsoFields(parts)) return null
  const date: Date = new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}
