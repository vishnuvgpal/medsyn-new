import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import {
  BACKOFF_AFTER_MS,
  BACKOFF_POLL_INTERVAL_MS,
  INITIAL_POLL_INTERVAL_MS,
  POLL_TIMEOUT_MS,
  useConversationSummary,
} from '@/plugins/summary/composables/useConversationSummary'
import type { DoctorsClinicalSummary } from '@/types/medaskDoctors'

function summaryRow(overrides: Partial<DoctorsClinicalSummary> = {}): DoctorsClinicalSummary {
  return {
    id: 'summary-1',
    conversation_id: 'conv-1',
    status: 'pending',
    sections: null,
    also_discussed: null,
    failure_reason: null,
    topic_count: 0,
    exchange_count: 0,
    review_points: [],
    started_at: '2026-10-15T10:00:00.000Z',
    completed_at: null,
    created_at: '2026-10-15T10:00:00.000Z',
    ...overrides,
  }
}

/** Mount the composable inside a host component so onUnmounted fires. */
function mountComposable() {
  let api: ReturnType<typeof useConversationSummary> | null = null
  const host = defineComponent({
    setup() {
      api = useConversationSummary()
      return () => h('div')
    },
  })
  const wrapper = mount(host)
  return { wrapper, api: api as unknown as ReturnType<typeof useConversationSummary> }
}

/** Advance fake timers and flush the promises each tick schedules. */
async function advance(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms)
}

describe('useConversationSummary', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })

  afterEach((): void => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('polls until the generation is ready, then stops', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    const get = vi
      .spyOn(medaskDoctorsApiClient.summary, 'get')
      .mockResolvedValueOnce(summaryRow())
      .mockResolvedValue(summaryRow({ status: 'ready', sections: [] }))

    const { api } = mountComposable()
    await api.start('conv-1')

    await advance(INITIAL_POLL_INTERVAL_MS)
    await advance(INITIAL_POLL_INTERVAL_MS)
    const callsAtReady: number = get.mock.calls.length

    await advance(INITIAL_POLL_INTERVAL_MS * 5)

    expect(callsAtReady).toBe(2)
    expect(get).toHaveBeenCalledTimes(callsAtReady)
  })

  it('stops polling when the generation fails', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    const get = vi
      .spyOn(medaskDoctorsApiClient.summary, 'get')
      .mockResolvedValue(summaryRow({ status: 'failed', failure_reason: 'citations' }))

    const { api } = mountComposable()
    await api.start('conv-1')
    await advance(INITIAL_POLL_INTERVAL_MS)
    await advance(INITIAL_POLL_INTERVAL_MS * 10)

    expect(get).toHaveBeenCalledTimes(1)
  })

  it('backs off to the slower interval after the backoff point', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    const get = vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(summaryRow())

    const { api } = mountComposable()
    await api.start('conv-1')

    await advance(BACKOFF_AFTER_MS)
    const callsAtBackoff: number = get.mock.calls.length

    // One slow interval minus a tick must add nothing.
    await advance(BACKOFF_POLL_INTERVAL_MS - 100)
    expect(get).toHaveBeenCalledTimes(callsAtBackoff)

    await advance(200)
    expect(get).toHaveBeenCalledTimes(callsAtBackoff + 1)
  })

  it('stops polling on unmount', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    const get = vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(summaryRow())

    const { wrapper, api } = mountComposable()
    await api.start('conv-1')
    await advance(INITIAL_POLL_INTERVAL_MS)
    const callsBeforeUnmount: number = get.mock.calls.length

    wrapper.unmount()
    await advance(INITIAL_POLL_INTERVAL_MS * 10)

    expect(get).toHaveBeenCalledTimes(callsBeforeUnmount)
  })

  it('leaves no timer running once it stops', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(
      summaryRow({ status: 'ready', sections: [] }),
    )

    const { api } = mountComposable()
    await api.start('conv-1')
    await advance(INITIAL_POLL_INTERVAL_MS)

    expect(vi.getTimerCount()).toBe(0)
  })

  it('gives up at the timeout rather than polling a dead generation', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    const get = vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(summaryRow())

    const { api } = mountComposable()
    await api.start('conv-1')
    await advance(POLL_TIMEOUT_MS + BACKOFF_POLL_INTERVAL_MS * 2)
    const callsAtTimeout: number = get.mock.calls.length

    await advance(BACKOFF_POLL_INTERVAL_MS * 10)

    expect(get).toHaveBeenCalledTimes(callsAtTimeout)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reports progress that advances while the generation runs', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(summaryRow())

    const { api } = mountComposable()
    await api.start('conv-1')
    expect(api.progressLabel.value).toContain('topics')

    await advance(INITIAL_POLL_INTERVAL_MS * 2)
    expect(api.progressLabel.value).toContain('Writing')

    await advance(BACKOFF_AFTER_MS)
    expect(api.progressLabel.value).toContain('Checking')
  })

  it('stop() is safe to call when nothing is scheduled', (): void => {
    const { api } = mountComposable()

    api.stop()
    api.stop()

    expect(vi.getTimerCount()).toBe(0)
  })
})
