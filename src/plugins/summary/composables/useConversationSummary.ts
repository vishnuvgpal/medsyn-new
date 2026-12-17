import { computed, onUnmounted, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'

import { useMedaskDoctorsSummaryStore } from '@/plugins/summary/stores/medaskDoctorsSummary'
import type { DoctorsClinicalSummary } from '@/types/medaskDoctors'

/** First polling interval, while a generation is likely to finish soon. */
export const INITIAL_POLL_INTERVAL_MS: number = 2000

/** Interval after the backoff point, for a generation taking its time. */
export const BACKOFF_POLL_INTERVAL_MS: number = 5000

/** How long at the fast interval before backing off. */
export const BACKOFF_AFTER_MS: number = 20000

/**
 * Stop polling here regardless. The backend reaps a pending row at 300s,
 * so a client that polls past that is asking a question already answered.
 */
export const POLL_TIMEOUT_MS: number = 300000

const PROGRESS_MAPPING: string = 'Grouping the conversation into topics'
const PROGRESS_WRITING: string = 'Writing the summary'
const PROGRESS_CHECKING: string = 'Checking it against the conversation'

interface UseConversationSummary {
  readonly summary: Ref<DoctorsClinicalSummary | null>
  readonly isGenerating: ComputedRef<boolean>
  readonly progressLabel: ComputedRef<string>
  readonly start: (conversationId: string) => Promise<void>
  readonly poll: (conversationId: string) => void
  readonly stop: () => void
}

/**
 * Own the polling lifecycle for one conversation's summary.
 *
 * Polling stops on `ready`, on `failed`, at the timeout, and on unmount. A
 * composable that keeps polling a closed panel is a bug: it burns requests
 * for a view nobody is looking at, and it holds the component alive.
 *
 * @returns The snapshot, derived state, and lifecycle controls.
 */
export function useConversationSummary(): UseConversationSummary {
  const store = useMedaskDoctorsSummaryStore()
  const timerId = ref<ReturnType<typeof setTimeout> | null>(null)
  const startedAt = ref<number>(0)
  const elapsedMs = ref<number>(0)

  const summary = computed<DoctorsClinicalSummary | null>(() => store.summary)
  const isGenerating = computed<boolean>(() => store.summary?.status === 'pending')

  const progressLabel = computed<string>(() => {
    if (elapsedMs.value >= BACKOFF_AFTER_MS) {
      return PROGRESS_CHECKING
    }
    if (elapsedMs.value >= INITIAL_POLL_INTERVAL_MS * 2) {
      return PROGRESS_WRITING
    }
    return PROGRESS_MAPPING
  })

  function stop(): void {
    if (timerId.value !== null) {
      clearTimeout(timerId.value)
      timerId.value = null
    }
  }

  function currentInterval(): number {
    return elapsedMs.value >= BACKOFF_AFTER_MS ? BACKOFF_POLL_INTERVAL_MS : INITIAL_POLL_INTERVAL_MS
  }

  function shouldKeepPolling(): boolean {
    if (!isGenerating.value) {
      return false
    }
    return elapsedMs.value < POLL_TIMEOUT_MS
  }

  function scheduleNextPoll(conversationId: string): void {
    stop()
    if (!shouldKeepPolling()) {
      return
    }
    const interval: number = currentInterval()
    timerId.value = setTimeout(() => {
      elapsedMs.value = Date.now() - startedAt.value
      void runPoll(conversationId)
    }, interval)
  }

  async function runPoll(conversationId: string): Promise<void> {
    await store.refreshSummary(conversationId)
    scheduleNextPoll(conversationId)
  }

  /**
   * Begin polling an already-running generation.
   *
   * @param conversationId - Conversation being summarised.
   */
  function poll(conversationId: string): void {
    startedAt.value = Date.now()
    elapsedMs.value = 0
    scheduleNextPoll(conversationId)
  }

  /**
   * Start a generation and poll it to completion.
   *
   * @param conversationId - Conversation to summarise.
   */
  async function start(conversationId: string): Promise<void> {
    stop()
    await store.createSummary(conversationId)
    poll(conversationId)
  }

  onUnmounted((): void => {
    stop()
  })

  return { summary, isGenerating, progressLabel, start, poll, stop }
}
