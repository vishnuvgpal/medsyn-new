import { readFileSync } from 'node:fs'

import topbarSource from '@/components/medask-doctors/chat/DoctorsChatTopBar.vue?raw'
import mobileSource from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue?raw'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsChatTopBar from '@/components/medask-doctors/chat/DoctorsChatTopBar.vue'

describe('DoctorsChatTopBar document toggle', (): void => {
  it('renders the documents toggle label with its count', (): void => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'Clinical review', documentCount: 3 },
    })

    expect(wrapper.find('.doctors-chat-topbar-action').text()).toContain(
      'Documents · 3',
    )
  })

  it('reflects the open state through class and aria-pressed', (): void => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'Clinical review', isDocumentsPanelOpen: true },
    })

    const toggle = wrapper.find('.doctors-chat-topbar-action')
    expect(toggle.classes()).toContain('is-on')
    expect(toggle.attributes('aria-pressed')).toBe('true')
  })

  it('emits toggleDocuments when the documents toggle is clicked', async (): Promise<void> => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'Clinical review' },
    })

    await wrapper.find('.doctors-chat-topbar-action').trigger('click')

    expect(wrapper.emitted('toggleDocuments')).toHaveLength(1)
  })
  it('declares nonshrinking wrapping chrome without claiming DOM geometry', (): void => {
    expect(topbarSource).toMatch(
      /\.doctors-chat-topbar \{[^}]*flex-shrink: 0;[^}]*flex-wrap: wrap;/s,
    )
    expect(topbarSource).toContain('max-width: min(34rem, 100%);')
    expect(mobileSource).toMatch(
      /\.doctors-mobile-topbar \{[^}]*flex-shrink: 0;[^}]*min-width: 0;/s,
    )
  })

  it('declares bounded proportional padding without claiming DOM geometry', (): void => {
    const sharedSource: string = readFileSync(
      `${process.cwd()}/src/assets/css/main.scss`,
      'utf8',
    )
    expect(sharedSource).toMatch(
      /\.doctors-chat-column \.doctors-chat-topbar \{[^}]*padding-inline: min\(2rem, 2%\);/s,
    )
    expect(topbarSource).toContain('padding: 0.875rem 2rem;')
    expect(topbarSource).toContain('height: 2.125rem;')
    expect(topbarSource).toContain('flex-shrink: 0;')
  })

  it('retains back and copy actions', async (): Promise<void> => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'Layout-only title', backTo: '/chat' },
    })
    try {
      await wrapper.get('[aria-label="Back"]').trigger('click')
      await wrapper.get('[aria-label="Copy question"]').trigger('click')
      expect(wrapper.emitted('back')).toHaveLength(1)
      expect(wrapper.emitted('copy')).toHaveLength(1)
    } finally {
      wrapper.unmount()
    }
  })
})
