import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { groupConversationHistory } from '@/lib/medaskDoctorsConversationHistory'
import type {
  DoctorsConversationHistoryGroup,
  DoctorsConversationSummary,
} from '@/types/medaskDoctors'

/** Supply the store ref; the sidebar never coordinates clocks or requests. */
interface UseConversationHistoryOptions {
  readonly conversations: Readonly<Ref<DoctorsConversationSummary[]>>
}
/** Expose ready sections during the sidebar render lifetime. */
interface ConversationHistoryProjection {
  readonly groups: ComputedRef<DoctorsConversationHistoryGroup[]>
}

/**
 * Maintain local calendar presentation for a mounted sidebar without network requests.
 * @param options - Existing reactive summaries; creation authority remains in the store.
 * @returns Groups; mount starts one midnight timeout/listener, unmount releases both.
 */
export function useMedaskDoctorsConversationHistory(
  options: UseConversationHistoryOptions,
): ConversationHistoryProjection {
  const now: Ref<Date> = ref(new Date())
  let midnightTimer: ReturnType<typeof setTimeout> | null = null
  const groups: ComputedRef<DoctorsConversationHistoryGroup[]> = computed(
    (): DoctorsConversationHistoryGroup[] =>
      groupConversationHistory({
        conversations: options.conversations.value,
        now: now.value,
      }),
  )
  /** Release current clock resource before rescheduling or teardown. */
  function clearMidnightTimer(): void {
    if (midnightTimer === null) return
    clearTimeout(midnightTimer)
    midnightTimer = null
  }
  /** Refresh locally on mount, timeout or visible resume; calendar construction handles DST. */
  function refreshHistoryClock(): void {
    clearMidnightTimer()
    now.value = new Date()
    const current: Date = now.value
    const nextMidnight: Date = new Date(
      current.getFullYear(),
      current.getMonth(),
      current.getDate() + 1,
    )
    midnightTimer = setTimeout(
      refreshHistoryClock,
      Math.max(1, nextMidnight.getTime() - current.getTime()),
    )
  }
  /** Catch up missed days or clock/timezone changes only when the document becomes visible. */
  function refreshWhenVisible(): void {
    if (document.visibilityState !== 'visible') return
    refreshHistoryClock()
  }
  /** Start the clock for the mounted sidebar, not on import. */
  function startHistoryClock(): void {
    refreshHistoryClock()
    document.addEventListener('visibilitychange', refreshWhenVisible)
  }
  /** Release both resources at Vue teardown; no persistent background work survives. */
  function stopHistoryClock(): void {
    clearMidnightTimer()
    document.removeEventListener('visibilitychange', refreshWhenVisible)
  }
  onMounted(startHistoryClock)
  onUnmounted(stopHistoryClock)
  return { groups }
}
