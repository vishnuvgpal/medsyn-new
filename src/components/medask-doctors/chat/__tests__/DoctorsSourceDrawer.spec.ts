import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsSourceDrawer from '@/components/medask-doctors/chat/DoctorsSourceDrawer.vue'
import type { DoctorsCitation } from '@/types/medaskDoctors'

vi.mock('@/components/medask-doctors/shared/DoctorsIcon.vue', () => ({
  default: { template: '<span />' },
}))

function citation(overrides: Partial<DoctorsCitation> = {}): DoctorsCitation {
  return {
    badge: 'AHA',
    year: '2024',
    title: '2024 AHA/ACC Guideline for the Management of Atrial Fibrillation',
    meta: 'Circulation · Guideline',
    tier: 1,
    ...overrides,
  } as DoctorsCitation
}

describe('DoctorsSourceDrawer', (): void => {
  it('renders one card per citation', (): void => {
    const wrapper = mount(DoctorsSourceDrawer, {
      props: {
        open: true,
        citations: [citation(), citation({ title: 'Second source', tier: 2 })],
      },
    })

    expect(wrapper.findAll('.doctors-drawer-card')).toHaveLength(2)
  })

  it('groups citations under their tier labels', (): void => {
    const wrapper = mount(DoctorsSourceDrawer, {
      props: {
        open: true,
        citations: [
          citation({ tier: 1 }),
          citation({ title: 'Abstract', tier: 3 }),
        ],
      },
    })

    const labels: string[] = wrapper
      .findAll('.doctors-drawer-group-label')
      .map((node) => node.text())
    expect(labels).toContain('Tier 1 · Clinical Guidelines')
    expect(labels).toContain('Tier 3 · PubMed Abstracts')
  })

  it('emits close when the close button is clicked', async (): Promise<void> => {
    const wrapper = mount(DoctorsSourceDrawer, {
      props: { open: true, citations: [citation()] },
    })

    await wrapper.find('.doctors-drawer-close').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })
  it('labels dormant drawer content without introducing a production mount', async (): Promise<void> => {
    const citations: DoctorsCitation[] = Array.from(
      { length: 30 },
      (_value: unknown, index: number): DoctorsCitation =>
        citation({ title: `Layout-only source ${index}` }),
    )
    const wrapper = mount(DoctorsSourceDrawer, {
      props: { open: true, citations },
    })
    try {
      const body = wrapper.get('.doctors-drawer-body')
      expect(body.attributes()).toMatchObject({
        tabindex: '0',
        role: 'region',
        'aria-label': 'Answer sources and takeaway',
      })
      expect(wrapper.classes()).toContain('is-open')
      expect(
        wrapper.get('.doctors-drawer-panel').attributes('aria-hidden'),
      ).toBe('false')
      expect(body.findAll('.doctors-drawer-card')).toHaveLength(30)
      await wrapper.get('.doctors-drawer-backdrop').trigger('click')
      await wrapper.get('.doctors-drawer-close').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(2)
      await wrapper.setProps({ open: false, citations: [] })
      expect(wrapper.classes()).not.toContain('is-open')
      expect(
        wrapper.get('.doctors-drawer-panel').attributes('aria-hidden'),
      ).toBe('true')
      expect(body.findAll('.doctors-drawer-card')).toHaveLength(0)
      await wrapper.setProps({
        open: true,
        mode: 'takeaway',
        takeaway: '<p>Layout-only takeaway</p>',
      })
      expect(body.text()).toContain('Layout-only takeaway')
      await wrapper.setProps({ takeaway: null })
      expect(body.text()).toContain('No takeaway generated')
    } finally {
      wrapper.unmount()
    }
  })
})
