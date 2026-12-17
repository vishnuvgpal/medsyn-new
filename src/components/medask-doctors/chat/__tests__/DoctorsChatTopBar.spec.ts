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
    expect(topbarSource).toContain('height: 36px;')
    expect(topbarSource).toContain('flex-shrink: 0;')
  })

  it('retains back and copy actions', async (): Promise<void> => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'Layout-only title', backTo: '/chat' },
    })
    try {
      await wrapper.get('[aria-label="Back"]').trigger('click')
      await wrapper.get('[aria-label="Copy conversation"]').trigger('click')
      expect(wrapper.emitted('back')).toHaveLength(1)
      expect(wrapper.emitted('copy')).toHaveLength(1)
    } finally {
      wrapper.unmount()
    }
  })

  it('places the PDF action just before copy and emits pdf on click', async (): Promise<void> => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'Clinical review' },
    })
    try {
      const actions: string[] = wrapper
        .findAll('.doctors-chat-topbar-actions > button')
        .map((button): string => button.attributes('aria-label') ?? '')
      // The new design puts PDF before the copy icon: Documents, plugin actions, PDF, copy.
      const copyIndex: number = actions.indexOf('Copy conversation')
      expect(actions[copyIndex - 1]).toBe('Save conversation as PDF')

      await wrapper.get('[aria-label="Save conversation as PDF"]').trigger('click')
      expect(wrapper.emitted('pdf')).toHaveLength(1)
    } finally {
      wrapper.unmount()
    }
  })

  it('disables copy and PDF when there is nothing to export', async (): Promise<void> => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'New conversation', canExport: false },
    })
    try {
      const copy = wrapper.get('[aria-label="Copy conversation"]')
      const pdf = wrapper.get('[aria-label="Save conversation as PDF"]')
      expect(copy.attributes('disabled')).toBeDefined()
      expect(pdf.attributes('disabled')).toBeDefined()

      await pdf.trigger('click')
      expect(wrapper.emitted('pdf')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })
})
