import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import DoctorsChatTopBar from '@/components/medask-doctors/chat/DoctorsChatTopBar.vue'
import DoctorsSummariseDialog from '@/components/medask-doctors/chat/DoctorsSummariseDialog.vue'
import { preparePrintSheet } from '@/lib/printAsPdf'
import type { DoctorsSummary } from '@/types/medaskDoctors'

const NOTE: DoctorsSummary = {
  id: 'summary-1',
  format: 'note',
  language: 'en',
  content_md: '### Heading\n\nA short note.',
  word_count: 5,
  slide_count: null,
}

const wrappers: VueWrapper[] = []

function mountDialog(): VueWrapper {
  const wrapper: VueWrapper = mount(DoctorsSummariseDialog, {
    props: { conversationId: 'chat-1' },
    attachTo: document.body,
  })
  wrappers.push(wrapper)
  return wrapper
}

beforeEach((): void => {
  setActivePinia(createPinia())
})

afterEach((): void => {
  wrappers.splice(0).forEach((wrapper: VueWrapper): void => wrapper.unmount())
  vi.restoreAllMocks()
  document.querySelectorAll('.doctors-print-sheet, .doctors-message-list').forEach((element: Element): void => element.remove())
})

describe('Summarise this chat', (): void => {
  it('asks for the chosen format and shows the summary', async (): Promise<void> => {
    const create = vi.spyOn(medaskDoctorsApiClient.summaries, 'create').mockResolvedValue(NOTE)
    const wrapper: VueWrapper = mountDialog()

    expect(wrapper.findAll('.doctors-summarise-option')).toHaveLength(3)
    await wrapper.find('.doctors-summarise-option').trigger('click')
    await flushPromises()

    expect(create).toHaveBeenCalledWith({ conversationId: 'chat-1', format: 'note', language: 'en' })
    expect(wrapper.find('.doctors-summarise-text').text()).toContain('A short note.')
    expect(wrapper.find('.doctors-summarise-sub').text()).toContain('5 words')
  })

  it('offers the slide file, not Copy and PDF, for slides', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summaries, 'create').mockResolvedValue({
      ...NOTE,
      format: 'ppt',
      content_md: null,
      word_count: null,
      slide_count: 6,
    })
    const wrapper: VueWrapper = mountDialog()

    await wrapper.findAll('.doctors-summarise-option')[2]?.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('6 slides ready')
    expect(wrapper.find('.doctors-summarise-primary').text()).toContain('Download PPT')
    expect(wrapper.text()).not.toContain('Copy')
  })

  it('asks again in the chosen language and warns about the translation', async (): Promise<void> => {
    const create = vi.spyOn(medaskDoctorsApiClient.summaries, 'create').mockResolvedValue(NOTE)
    const wrapper: VueWrapper = mountDialog()
    await wrapper.find('.doctors-summarise-option').trigger('click')
    await flushPromises()

    await wrapper.find('.doctors-summarise-language .doctors-summarise-action').trigger('click')
    await wrapper.findAll('.doctors-summarise-language-menu button')[1]?.trigger('click')
    await flushPromises()

    expect(create).toHaveBeenLastCalledWith({ conversationId: 'chat-1', format: 'note', language: 'hi' })
    expect(wrapper.text()).toContain('AI-generated translation')
  })

  it('says so when the summary could not be written, and tries again', async (): Promise<void> => {
    const create = vi
      .spyOn(medaskDoctorsApiClient.summaries, 'create')
      .mockRejectedValueOnce(new Error('upstream'))
      .mockResolvedValueOnce(NOTE)
    const wrapper: VueWrapper = mountDialog()

    await wrapper.find('.doctors-summarise-option').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('The summary could not be written')

    await wrapper.find('.doctors-summarise-primary').trigger('click')
    await flushPromises()
    expect(create).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.doctors-summarise-text').exists()).toBe(true)
  })

  it('closes on Escape', async (): Promise<void> => {
    const wrapper: VueWrapper = mountDialog()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

describe('chat top bar: Summarise and PDF', (): void => {
  it('shows neither unless asked to', (): void => {
    const wrapper = mount(DoctorsChatTopBar, { props: { title: 'Clinical review' } })
    expect(wrapper.text()).not.toContain('Summarise')
    expect(wrapper.text()).not.toContain('PDF')
  })

  it('emits summarise and savePdf', async (): Promise<void> => {
    const wrapper = mount(DoctorsChatTopBar, {
      props: { title: 'Clinical review', showSummarise: true, showSavePdf: true },
    })
    await wrapper.find('[title="Summarise this chat"]').trigger('click')
    await wrapper.find('[title="Save this chat as a PDF"]').trigger('click')
    expect(wrapper.emitted('summarise')).toHaveLength(1)
    expect(wrapper.emitted('savePdf')).toHaveLength(1)
  })

  it('has no back arrow unless a destination is given', (): void => {
    const wrapper = mount(DoctorsChatTopBar, { props: { title: 'Clinical review' } })
    expect(wrapper.find('.is-back').exists()).toBe(false)
  })
})

describe('Save as PDF', (): void => {
  it('copies the conversation into a print sheet without its buttons, then restores the page', (): void => {
    const list: HTMLDivElement = document.createElement('div')
    list.className = 'doctors-message-list'
    list.innerHTML = '<p>An answer.</p><button>Copy response</button><div class="doctors-follow-ups">Ask a follow up</div>'
    document.body.append(list)
    document.documentElement.setAttribute('data-theme', 'dark')
    document.title = 'MedSyn'

    const restore: (() => void) | null = preparePrintSheet({ part: 'chat', title: 'Treatment plan' })

    const sheet: Element | null = document.querySelector('.doctors-print-sheet')
    expect(sheet?.textContent).toContain('Treatment plan')
    expect(sheet?.textContent).toContain('An answer.')
    expect(sheet?.querySelector('button')).toBeNull()
    expect(sheet?.querySelector('.doctors-follow-ups')).toBeNull()
    expect(document.documentElement.getAttribute('data-print')).toBe('chat')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(document.title).toBe('Treatment plan')
    // The conversation on screen keeps its buttons.
    expect(list.querySelector('button')).not.toBeNull()

    restore?.()
    expect(document.querySelector('.doctors-print-sheet')).toBeNull()
    expect(document.documentElement.hasAttribute('data-print')).toBe(false)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(document.title).toBe('MedSyn')
    document.documentElement.removeAttribute('data-theme')
  })

  it('does nothing when there is no conversation on screen', (): void => {
    expect(preparePrintSheet({ part: 'chat' })).toBeNull()
  })
})
