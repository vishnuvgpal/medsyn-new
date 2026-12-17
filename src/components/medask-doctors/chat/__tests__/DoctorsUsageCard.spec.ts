import type { DoctorsAllocationState, DoctorsUsageSnapshot } from '@/types/medaskDoctors'
import type { VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsUsageCard from '@/components/medask-doctors/chat/DoctorsUsageCard.vue'

function usageSnapshot(overrides: Partial<DoctorsUsageSnapshot> = {}): DoctorsUsageSnapshot {
  return {
    used_percentage: 12,
    resets_at_label: 'Resets at 12:00 AM',
    accounting_enforcement_mode: 'enforced',
    allocation_state: 'allocated',
    team_name: 'Riverside Clinic',
    available_allocation_credits: 240,
    doctor_credits_used: 60,
    partially_measured_usage_count: 0,
    unmeasured_usage_count: 0,
    is_over_limit: false,
    ...overrides,
  }
}

function mountCard(usage: DoctorsUsageSnapshot | null): VueWrapper {
  return mount(DoctorsUsageCard, { props: { usage } })
}

function testIdText(wrapper: VueWrapper, testId: string): string {
  return wrapper.find(`[data-testid="${testId}"]`).text()
}

describe('DoctorsUsageCard', (): void => {
  describe('daily question usage', (): void => {
    it('shows the daily percentage, its bar and the reset label for an older payload without accounting fields', (): void => {
      const wrapper: VueWrapper = mountCard({
        used_percentage: 12,
        resets_at_label: 'Resets at 12:00 AM',
      })

      expect(wrapper.text()).toContain('12%')
      expect(wrapper.find('.doctors-usage-bar').attributes('style')).toContain('width: 12%')
      expect(wrapper.text()).toContain('Resets at 12:00 AM')
      expect(wrapper.find('[data-testid="doctors-usage-unmetered"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="doctors-usage-allocated"]').exists()).toBe(false)
    })

    it('shows the empty card when there is no usage snapshot yet', (): void => {
      const wrapper: VueWrapper = mountCard(null)

      expect(wrapper.text()).toContain('0%')
      expect(wrapper.text()).toContain('Resets at 12:00 AM')
    })

    it('never derives a credit percentage, so the only percent sign is the daily one', (): void => {
      const wrapper: VueWrapper = mountCard(usageSnapshot())

      expect(wrapper.text().match(/%/g)).toHaveLength(1)
    })
  })

  describe('accounting mode off', (): void => {
    it('says chats are unmetered and shows no credit figures', (): void => {
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({
          accounting_enforcement_mode: 'off',
          allocation_state: 'unmetered',
          team_name: null,
          available_allocation_credits: null,
          doctor_credits_used: null,
          partially_measured_usage_count: null,
          unmeasured_usage_count: null,
          is_over_limit: false,
        }),
      )

      expect(testIdText(wrapper, 'doctors-usage-unmetered')).toContain('unmetered')
      expect(wrapper.text()).not.toContain('Available credits')
      expect(wrapper.text()).not.toContain('Not available')
      expect(wrapper.text()).not.toContain('Over limit')
    })

    it('keeps the daily usage bar when accounting is off', (): void => {
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({ accounting_enforcement_mode: 'off', allocation_state: 'unmetered' }),
      )

      expect(wrapper.text()).toContain('12%')
      expect(wrapper.text()).toContain('Resets at 12:00 AM')
    })
  })

  describe('accounting enforced and allocated', (): void => {
    it('shows the Team name and the doctor own available and used credits', (): void => {
      const wrapper: VueWrapper = mountCard(usageSnapshot())

      expect(testIdText(wrapper, 'doctors-usage-team')).toBe('Riverside Clinic')
      expect(testIdText(wrapper, 'doctors-usage-available-credits')).toBe('240')
      expect(testIdText(wrapper, 'doctors-usage-credits-used')).toBe('60')
    })

    it('shows a zero balance as zero', (): void => {
      const wrapper: VueWrapper = mountCard(usageSnapshot({ available_allocation_credits: 0 }))

      expect(testIdText(wrapper, 'doctors-usage-available-credits')).toBe('0')
    })

    it('shows over limit instead of a negative balance when the server flags it', (): void => {
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({ available_allocation_credits: -35, is_over_limit: true }),
      )

      expect(testIdText(wrapper, 'doctors-usage-available-credits')).toBe('Over limit')
      expect(wrapper.find('.doctors-usage-over-limit').exists()).toBe(true)
      expect(wrapper.text()).not.toContain('-35')
    })

    it('trusts the server flag rather than deciding over limit from the balance', (): void => {
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({ available_allocation_credits: 240, is_over_limit: true }),
      )

      expect(testIdText(wrapper, 'doctors-usage-available-credits')).toBe('Over limit')
    })

    it('shows the balance and no over-limit style when the server does not flag it', (): void => {
      const wrapper: VueWrapper = mountCard(usageSnapshot({ is_over_limit: false }))

      expect(testIdText(wrapper, 'doctors-usage-available-credits')).toBe('240')
      expect(wrapper.find('.doctors-usage-over-limit').exists()).toBe(false)
    })

    it('shows not available instead of zero when an allocated figure is missing', (): void => {
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({ available_allocation_credits: null, doctor_credits_used: null }),
      )

      expect(testIdText(wrapper, 'doctors-usage-available-credits')).toBe('Not available')
      expect(testIdText(wrapper, 'doctors-usage-credits-used')).toBe('Not available')
    })
  })

  describe('accounting enforced and not spendable', (): void => {
    it.each([
      ['not_allocated', 'No credits are allocated'],
      ['inactive_subscription', 'not active'],
      ['expired', 'has expired'],
    ] as const)(
      'shows the %s notice and no credit figures',
      (allocationState: DoctorsAllocationState, expectedCopy: string): void => {
        const wrapper: VueWrapper = mountCard(
          usageSnapshot({
            allocation_state: allocationState,
            team_name: null,
            available_allocation_credits: null,
            doctor_credits_used: null,
          }),
        )

        expect(testIdText(wrapper, 'doctors-usage-allocation-notice')).toContain(expectedCopy)
        expect(wrapper.find('[data-testid="doctors-usage-available-credits"]').exists()).toBe(false)
        expect(wrapper.find('[data-testid="doctors-usage-credits-used"]').exists()).toBe(false)
      },
    )

    it('falls back to the daily usage only for an allocation state this build does not know', (): void => {
      // Simulates a newer backend; the card must not crash or invent a figure.
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({
          allocation_state: 'future_state' as unknown as DoctorsAllocationState,
        }),
      )

      expect(wrapper.text()).toContain('12%')
      expect(wrapper.find('[data-testid="doctors-usage-allocation-notice"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="doctors-usage-available-credits"]').exists()).toBe(false)
    })
  })

  describe('partially measured and not measured counts', (): void => {
    it('hides both counts when they are zero or null', (): void => {
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({ partially_measured_usage_count: 0, unmeasured_usage_count: null }),
      )

      expect(wrapper.find('[data-testid="doctors-usage-partially-measured"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="doctors-usage-unmeasured"]').exists()).toBe(false)
    })

    it('shows the partially measured count when it is non-zero', (): void => {
      const wrapper: VueWrapper = mountCard(usageSnapshot({ partially_measured_usage_count: 2 }))

      expect(testIdText(wrapper, 'doctors-usage-partially-measured')).toBe('2')
      expect(wrapper.text()).toContain('Partially measured')
      expect(wrapper.find('[data-testid="doctors-usage-unmeasured"]').exists()).toBe(false)
    })

    it('shows the not measured count when it is non-zero', (): void => {
      const wrapper: VueWrapper = mountCard(usageSnapshot({ unmeasured_usage_count: 1 }))

      expect(testIdText(wrapper, 'doctors-usage-unmeasured')).toBe('1')
      expect(wrapper.text()).toContain('Not measured')
      expect(wrapper.find('[data-testid="doctors-usage-partially-measured"]').exists()).toBe(false)
    })

    it('never shows pending or over-ceiling copy', (): void => {
      const wrapper: VueWrapper = mountCard(
        usageSnapshot({ partially_measured_usage_count: 3, unmeasured_usage_count: 4 }),
      )

      expect(wrapper.text().toLowerCase()).not.toContain('pending')
      expect(wrapper.text().toLowerCase()).not.toContain('ceiling')
    })
  })
})
