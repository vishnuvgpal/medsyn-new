import { describe, expect, it } from 'vitest'

import {
  buildConversationPlainText,
  buildConversationPrintHtml,
  hasExportableMessages,
} from '@/lib/conversationExport'
import type { ReadonlyDoctorsMessage } from '@/types/medaskDoctors'

const messages: readonly ReadonlyDoctorsMessage[] = [
  { id: 'u1', role: 'user', content: 'What is the dose?', status: 'completed' },
  { id: 'a1', role: 'assistant', content: '**5 mg** daily', status: 'completed' },
  { id: 'u2', role: 'user', content: '  ', status: 'completed' },
  { id: 'a2', role: 'assistant', content: '', status: 'streaming' },
]

function fakeMarkdown(source: string): string {
  return `<md>${source}</md>`
}

describe('hasExportableMessages', (): void => {
  it('returns true when any message has visible content', (): void => {
    expect(hasExportableMessages({ messages })).toBe(true)
  })

  it('returns false when every message is blank', (): void => {
    expect(hasExportableMessages({ messages: messages.slice(2) })).toBe(false)
  })
})

describe('buildConversationPlainText', (): void => {
  it('labels every non-blank turn in order under the title', (): void => {
    const text: string = buildConversationPlainText({
      title: 'Dosing review',
      messages,
    })

    expect(text).toBe(
      'Dosing review\n\nDoctor:\nWhat is the dose?\n\nMedAsk:\n**5 mg** daily\n',
    )
  })

  it('returns an empty string when there is nothing to copy', (): void => {
    expect(
      buildConversationPlainText({ title: 'Empty', messages: messages.slice(2) }),
    ).toBe('')
  })
})

describe('buildConversationPrintHtml', (): void => {
  it('renders assistant turns through markdown and escapes doctor turns', (): void => {
    const html: string = buildConversationPrintHtml({
      title: 'Review <b>A</b>',
      messages: [
        { id: 'u1', role: 'user', content: '<script>x</script>', status: 'completed' },
        { id: 'a1', role: 'assistant', content: 'Answer', status: 'completed' },
      ],
      renderMarkdown: fakeMarkdown,
      exportedAt: new Date('2026-11-27T10:00:00Z'),
    })

    expect(html).toContain('<title>Review &lt;b&gt;A&lt;/b&gt;</title>')
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;')
    expect(html).not.toContain('<script>x</script>')
    expect(html).toContain('<md>Answer</md>')
    expect(html).toContain('Doctor')
    expect(html).toContain('MedAsk')
  })

  it('lets long turns flow across pages instead of jumping to the next one', (): void => {
    const html: string = buildConversationPrintHtml({
      title: 'T',
      messages,
      renderMarkdown: fakeMarkdown,
      exportedAt: new Date('2026-11-27T10:00:00Z'),
    })

    // A whole-turn avoid rule pushed a long answer to page 2, leaving page 1 blank.
    expect(html).not.toMatch(/\.turn \{[^}]*break-inside/)
    expect(html).toMatch(/\.turn-label \{[^}]*break-after: avoid/)
  })

  it('omits blank turns', (): void => {
    const html: string = buildConversationPrintHtml({
      title: 'T',
      messages: messages.slice(2),
      renderMarkdown: fakeMarkdown,
      exportedAt: new Date('2026-11-27T10:00:00Z'),
    })

    expect(html).not.toContain('class="turn')
  })
})
