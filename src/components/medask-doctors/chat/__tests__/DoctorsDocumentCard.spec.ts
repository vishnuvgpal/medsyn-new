import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsDocumentCard from '@/components/medask-doctors/chat/DoctorsDocumentCard.vue'
import type { DoctorsConversationDocument } from '@/types/medaskDoctors'

vi.mock('@/components/medask-doctors/shared/DoctorsIcon.vue', () => ({
  default: { template: '<span />' },
}))

function conversationDocument(
  overrides: Partial<DoctorsConversationDocument> = {},
): DoctorsConversationDocument {
  return {
    id: 'doc-1',
    conversationId: 'conv-1',
    documentName: 'angiography-report-2024-11.pdf',
    documentType: 'pdf',
    documentSizeInMb: 3,
    documentSizeInBytes: 2_516_582,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    status: 'ready',
    progress: 100,
    errorLabel: null,
    ...overrides,
  }
}

function mountCard(overrides: Partial<DoctorsConversationDocument> = {}) {
  return mount(DoctorsDocumentCard, {
    props: { conversationDocument: conversationDocument(overrides) },
  })
}

describe('DoctorsDocumentCard', (): void => {
  it('renders the document name, format badge and formatted size', (): void => {
    const wrapper = mountCard()

    expect(wrapper.find('.doctors-doc-name').text()).toBe('angiography-report-2024-11.pdf')
    expect(wrapper.find('.doctors-format-badge').text()).toBe('pdf')
    expect(wrapper.text()).toContain('2.4 MB')
  })

  it('renders the progress bar and percentage while status is uploading', (): void => {
    const wrapper = mountCard({ status: 'uploading', progress: 42 })

    expect(wrapper.find('.doctors-doc-progress').exists()).toBe(true)
    expect(wrapper.find('.doctors-doc-status').text()).toContain('Uploading · 42%')
    expect(wrapper.find('.doctors-doc-progress-bar').attributes('style')).toContain('width: 42%')
  })

  it('renders the error label in the failed state', (): void => {
    const wrapper = mountCard({ status: 'failed', errorLabel: 'File too large' })

    expect(wrapper.find('.doctors-doc-status').text()).toContain('File too large')
    expect(wrapper.find('.doctors-doc-card').classes()).toContain('is-failed')
  })

  it('renders the ready status line when status is ready', (): void => {
    const wrapper = mountCard()

    expect(wrapper.find('.doctors-doc-status').text()).toContain('Ready for context')
  })

  it('applies the format-img thumbnail family for an image document type', (): void => {
    const wrapper = mountCard({ documentType: 'png' })

    expect(wrapper.find('.doctors-doc-thumb').classes()).toContain('format-img')
  })

  it('applies the format-txt thumbnail family for an unknown document type', (): void => {
    const wrapper = mountCard({ documentType: 'xyz' })

    expect(wrapper.find('.doctors-doc-thumb').classes()).toContain('format-txt')
  })

  it('emits remove with the conversationDocumentId when the remove button is clicked', async (): Promise<void> => {
    const wrapper = mountCard()

    await wrapper.find('.doctors-doc-remove').trigger('click')

    expect(wrapper.emitted('remove')).toEqual([[{ conversationDocumentId: 'doc-1' }]])
  })

  it('emits attach with the conversationDocumentId when the card is clicked', async (): Promise<void> => {
    const wrapper = mountCard()

    await wrapper.find('.doctors-doc-card').trigger('click')

    expect(wrapper.emitted('attach')).toEqual([[{ conversationDocumentId: 'doc-1' }]])
  })

  it('does not emit attach when the remove button is clicked', async (): Promise<void> => {
    const wrapper = mountCard()

    await wrapper.find('.doctors-doc-remove').trigger('click')

    expect(wrapper.emitted('attach')).toBeUndefined()
  })
})
