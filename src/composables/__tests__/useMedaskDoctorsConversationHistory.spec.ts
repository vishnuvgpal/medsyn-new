import { computed, defineComponent, h, nextTick, ref } from 'vue'
import type { Ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMedaskDoctorsConversationHistory } from '@/composables/useMedaskDoctorsConversationHistory'
import type { DoctorsConversationSummary } from '@/types/medaskDoctors'

/** Build summary fixtures independently of activity. */
function summary(created: Date): DoctorsConversationSummary {
  return {
    id: created.toISOString(),
    title: 'Synthetic',
    createdAt: created.toISOString(),
    updated_at: '2030-01-01T00:00:00Z',
    last_message_preview: null,
    is_patient_scoped: false,
    patient_id: null,
  }
}
let wrappers: VueWrapper[] = []
let visibilityDescriptor: PropertyDescriptor | undefined

/** Mount a real lifecycle owner; serialize its projection rather than mock the policy. */
function mountHistory(conversations: Ref<DoctorsConversationSummary[]>): VueWrapper {
  const host = defineComponent({
    setup() {
      const { groups } = useMedaskDoctorsConversationHistory({ conversations })
      const text = computed<string>((): string => JSON.stringify(groups.value))
      return (): ReturnType<typeof h> => h('div', text.value)
    },
  })
  const wrapper: VueWrapper = mount(host)
  wrappers.push(wrapper)
  return wrapper
}
/** Read only test-host serialized outputs with a shape supplied by the real projection. */
function labels(wrapper: VueWrapper): string {
  return wrapper.text()
}

describe('mounted local history clock', (): void => {
  beforeEach((): void => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date(2027, 0, 3, 23, 59))
    visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState')
  })
  afterEach((): void => {
    wrappers.forEach((wrapper: VueWrapper): void => wrapper.unmount())
    wrappers = []
    if (visibilityDescriptor)
      Object.defineProperty(document, 'visibilityState', visibilityDescriptor)
    else Reflect.deleteProperty(document, 'visibilityState')
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  it('ages Today and seven-day rows at next local midnight with one timer and reactive additions', async (): Promise<void> => {
    const conversations: Ref<DoctorsConversationSummary[]> = ref([
      summary(new Date(2027, 0, 3, 12)),
      summary(new Date(2026, 11, 27, 12)),
    ])
    const timeoutSpy = vi.spyOn(globalThis, 'setTimeout')
    const wrapper: VueWrapper = mountHistory(conversations)
    expect(timeoutSpy.mock.calls.filter((call): boolean => call[1] === 60_000)).toHaveLength(1)
    expect(labels(wrapper)).toContain('"label":"Today"')
    expect(labels(wrapper)).toContain('7 days ago')
    // Vue's first mounted app schedules a 3s devtools probe; settle that unrelated timer.
    await vi.advanceTimersByTimeAsync(3_000)
    expect(vi.getTimerCount()).toBe(1)
    await vi.advanceTimersByTimeAsync(57_000)
    await nextTick()
    expect(labels(wrapper)).toContain('1 day ago')
    expect(labels(wrapper)).toContain('27/12/2026')
    conversations.value = [summary(new Date(2027, 0, 4, 1))]
    await nextTick()
    expect(labels(wrapper)).toContain('"label":"Today"')
    wrapper.unmount()
    wrappers = []
    expect(vi.getTimerCount()).toBe(0)
  })
  it.each([new Date(2026, 2, 8), new Date(2026, 10, 1)])(
    'schedules next civil midnight on DST date %s and removes listener on remount',
    async (current: Date): Promise<void> => {
      vi.setSystemTime(current)
      const timeout = vi.spyOn(globalThis, 'setTimeout')
      const remove = vi.spyOn(document, 'removeEventListener')
      const next: Date = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1)
      const host: VueWrapper = mountHistory(ref([summary(current)]))
      const delay: number = next.getTime() - current.getTime()
      expect(timeout.mock.calls.some((call): boolean => call[1] === delay)).toBe(true)
      if (process.env.TZ === 'America/New_York')
        expect(delay).toBe(current.getMonth() === 2 ? 23 * 3600000 : 25 * 3600000)
      host.unmount()
      wrappers = []
      expect(remove.mock.calls.some((call): boolean => call[0] === 'visibilitychange')).toBe(true)
      const remounted: VueWrapper = mountHistory(ref([summary(current)]))
      await vi.advanceTimersByTimeAsync(3000)
      expect(vi.getTimerCount()).toBe(1)
      remounted.unmount()
      wrappers = []
      expect(vi.getTimerCount()).toBe(0)
    },
  )

  it('ignores hidden events and catches up on visible resume without transport, replacing timer', async (): Promise<void> => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const wrapper: VueWrapper = mountHistory(ref([summary(new Date(2027, 0, 3, 12))]))
    vi.setSystemTime(new Date(2027, 0, 7, 12))
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    })
    document.dispatchEvent(new Event('visibilitychange'))
    await nextTick()
    expect(labels(wrapper)).toContain('"label":"Today"')
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    })
    document.dispatchEvent(new Event('visibilitychange'))
    await nextTick()
    expect(labels(wrapper)).toContain('4 days ago')
    expect(vi.getTimerCount()).toBe(1)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
