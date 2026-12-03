import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsMessageBubble from '@/components/medask-doctors/chat/DoctorsMessageBubble.vue'
import type { DoctorsConversationDocument, DoctorsMessage } from '@/types/medaskDoctors'

function conversationDocument(
  overrides: Partial<DoctorsConversationDocument> = {},
): DoctorsConversationDocument {
  return {
    id: 'document-1',
    conversationId: 'conversation-1',
    documentName: 'angiography-report.pdf',
    documentType: 'pdf',
    documentSizeInMb: 2,
    documentSizeInBytes: 2_097_152,
    createdAt: '2026-08-16T10:00:00Z',
    updatedAt: null,
    status: 'ready',
    progress: 100,
    errorLabel: null,
    ...overrides,
  }
}

function message(overrides: Partial<DoctorsMessage> = {}): DoctorsMessage {
  return {
    id: 'message-1',
    role: 'user',
    content: 'Please review these reports.',
    status: 'completed',
    attachedDocumentIds: [],
    ...overrides,
  }
}

function mountBubble(params: {
  message?: DoctorsMessage
  attachedDocuments?: DoctorsConversationDocument[]
}) {
  return mount(DoctorsMessageBubble, {
    props: {
      message: params.message ?? message(),
      renderedContent: '<p>Rendered response</p>',
      statusNote: '',
      attachedDocuments: params.attachedDocuments ?? [],
    },
  })
}

describe('DoctorsMessageBubble response copy', (): void => {
  it('renders an accessible copy button and emits original assistant Markdown', async (): Promise<void> => {
    const rawContent = '**Original** answer\n\n- item'
    const wrapper = mountBubble({ message: message({ role: 'assistant', content: rawContent }) })

    const copyButton = wrapper.get('button[aria-label="Copy response"]')
    expect(copyButton.attributes('type')).toBe('button')
    await copyButton.trigger('click')

    expect(wrapper.emitted('copy')).toEqual([[{ text: rawContent }]])
  })

  it('does not render a copy button for user or blank assistant messages', (): void => {
    expect(mountBubble({}).find('[aria-label="Copy response"]').exists()).toBe(false)
    expect(
      mountBubble({ message: message({ role: 'assistant', content: '   ' }) })
        .find('[aria-label="Copy response"]')
        .exists(),
    ).toBe(false)
  })
})

describe('DoctorsMessageBubble conversation documents', (): void => {
  it('renders one attachment pill for every resolved document on a user message', (): void => {
    const wrapper = mountBubble({
      attachedDocuments: [
        conversationDocument(),
        conversationDocument({ id: 'document-2', documentName: 'lab-results.png', documentType: 'png' }),
      ],
    })

    const pills = wrapper.findAll('.doctors-message-attachment')
    expect(pills).toHaveLength(2)
    expect(pills[0]?.text()).toContain('pdf')
    expect(pills[0]?.text()).toContain('angiography-report.pdf')
    expect(pills[1]?.text()).toContain('png')
    expect(pills[1]?.text()).toContain('lab-results.png')
  })

  it('does not render attachment pills or an answer-used tag for an assistant message', (): void => {
    const wrapper = mountBubble({
      message: message({ role: 'assistant', content: 'The answer.' }),
      attachedDocuments: [conversationDocument()],
    })

    expect(wrapper.find('.doctors-message-attachments').exists()).toBe(false)
    expect(wrapper.find('.doctors-message-cited').text()).toContain('Answer used 1 attached document')
  })

  it('uses the plural answer-used tag when an assistant turn has multiple documents', (): void => {
    const wrapper = mountBubble({
      message: message({ role: 'assistant', content: 'The answer.' }),
      attachedDocuments: [conversationDocument(), conversationDocument({ id: 'document-2' })],
    })

    expect(wrapper.find('.doctors-message-cited').text()).toContain('Answer used 2 attached documents')
  })

  it('renders no document affordance when resolved documents are empty', (): void => {
    const wrapper = mountBubble({
      message: message({ role: 'assistant', content: 'The answer.' }),
    })

    expect(wrapper.find('.doctors-message-attachments').exists()).toBe(false)
    expect(wrapper.find('.doctors-message-cited').exists()).toBe(false)
  })
})
