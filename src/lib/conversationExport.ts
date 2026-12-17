/**
 * Whole-conversation export: plain text for the clipboard and a print-ready
 * HTML document the browser turns into a PDF.
 *
 * Pure functions only — markdown rendering is injected so this module stays
 * free of the mermaid/markdown-it runtime and is trivially testable.
 */
import type { ReadonlyDoctorsMessage } from '@/types/medaskDoctors'

const ROLE_LABELS: Record<ReadonlyDoctorsMessage['role'], string> = {
  user: 'Doctor',
  assistant: 'MedAsk',
}

interface MessagesOptions {
  readonly messages: readonly ReadonlyDoctorsMessage[]
}
interface PlainTextOptions extends MessagesOptions {
  readonly title: string
}
interface PrintHtmlOptions extends PlainTextOptions {
  readonly renderMarkdown: (source: string) => string
  readonly exportedAt: Date
}

/**
 * Keep only turns with visible content; streaming placeholders and blank
 * rows would print as empty labelled blocks.
 *
 * @param params.messages - The conversation's messages in display order.
 * @returns The messages worth exporting.
 */
function exportableMessages(
  params: MessagesOptions,
): readonly ReadonlyDoctorsMessage[] {
  return params.messages.filter(
    (message: ReadonlyDoctorsMessage): boolean =>
      message.content.trim().length > 0,
  )
}

/**
 * Report whether the conversation has anything to copy or print.
 *
 * @param params.messages - The conversation's messages.
 * @returns True when at least one turn has visible content.
 */
export function hasExportableMessages(params: MessagesOptions): boolean {
  return exportableMessages(params).length > 0
}

/**
 * Build the whole conversation as labelled plain text for the clipboard.
 *
 * Assistant turns keep their original Markdown, matching the per-response
 * copy button.
 *
 * @param params.title - Conversation title, used as the heading line.
 * @param params.messages - The conversation's messages in display order.
 * @returns The transcript text, or an empty string when nothing is exportable.
 */
export function buildConversationPlainText(params: PlainTextOptions): string {
  const turns: string[] = exportableMessages(params).map(
    (message: ReadonlyDoctorsMessage): string =>
      `${ROLE_LABELS[message.role]}:\n${message.content.trim()}\n`,
  )
  if (turns.length === 0) return ''
  return [`${params.title}\n`, ...turns].join('\n')
}

/**
 * Escape text for safe insertion into HTML.
 *
 * @param text - Untrusted text.
 * @returns HTML-escaped text.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Render one turn's body: assistant Markdown through the (sanitising)
 * renderer, doctor text escaped verbatim.
 *
 * @param params.message - The turn to render.
 * @param params.renderMarkdown - Markdown-to-safe-HTML renderer.
 * @returns The turn's body HTML.
 */
function turnBodyHtml(params: {
  readonly message: ReadonlyDoctorsMessage
  readonly renderMarkdown: (source: string) => string
}): string {
  if (params.message.role === 'assistant') {
    return params.renderMarkdown(params.message.content)
  }
  return `<p class="doctor-text">${escapeHtml(params.message.content.trim())}</p>`
}

/**
 * Render one labelled turn block.
 *
 * @param params.message - The turn to render.
 * @param params.renderMarkdown - Markdown-to-safe-HTML renderer.
 * @returns The turn's section HTML.
 */
function turnHtml(params: {
  readonly message: ReadonlyDoctorsMessage
  readonly renderMarkdown: (source: string) => string
}): string {
  return [
    `<section class="turn turn-${params.message.role}">`,
    `<div class="turn-label">${ROLE_LABELS[params.message.role]}</div>`,
    `<div class="turn-body">${turnBodyHtml(params)}</div>`,
    '</section>',
  ].join('')
}

const PRINT_STYLES: string = `
  @page { margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #14233f; font-size: 11pt; line-height: 1.5; margin: 0; }
  header { border-bottom: 1px solid #d5dbe5; padding-bottom: 8pt; margin-bottom: 14pt; }
  h1 { font-size: 16pt; margin: 0 0 2pt; }
  .meta { color: #5b6880; font-size: 9pt; }
  .turn { margin: 0 0 12pt; }
  .turn-label { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.04em;
    text-transform: uppercase; color: #5b6880; margin-bottom: 3pt; break-after: avoid; }
  .turn-body h1, .turn-body h2, .turn-body h3, .turn-body h4 { break-after: avoid; }
  .turn-body h1 { font-size: 14pt; } .turn-body h2 { font-size: 12.5pt; } .turn-body h3 { font-size: 11.5pt; }
  .turn-body tr, .turn-body svg, .turn-user .turn-body { break-inside: avoid; }
  p, li { orphans: 2; widows: 2; }
  .turn-user .turn-body { background: #f2f5fa; border-radius: 6pt; padding: 6pt 9pt; }
  .doctor-text { margin: 0; white-space: pre-wrap; }
  .turn-body p { margin: 0 0 6pt; }
  .turn-body pre { white-space: pre-wrap; background: #f6f7f9; padding: 6pt; border-radius: 4pt; }
  .turn-body table { border-collapse: collapse; margin: 6pt 0; }
  .turn-body th, .turn-body td { border: 1px solid #d5dbe5; padding: 3pt 6pt; text-align: left; }
  .turn-body svg { max-width: 100%; height: auto; }
  a { color: inherit; }
`

/**
 * Build a standalone, print-styled HTML document of the whole conversation.
 *
 * @param params.title - Conversation title.
 * @param params.messages - The conversation's messages in display order.
 * @param params.renderMarkdown - Markdown-to-safe-HTML renderer for answers.
 * @param params.exportedAt - Timestamp printed in the header.
 * @returns A complete HTML document string.
 */
export function buildConversationPrintHtml(params: PrintHtmlOptions): string {
  const title: string = escapeHtml(params.title)
  const turns: string = exportableMessages(params)
    .map((message: ReadonlyDoctorsMessage): string =>
      turnHtml({ message, renderMarkdown: params.renderMarkdown }),
    )
    .join('')
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    `<title>${title}</title><style>${PRINT_STYLES}</style></head><body>`,
    `<header><h1>${title}</h1>`,
    `<div class="meta">MedAsk conversation · exported ${escapeHtml(params.exportedAt.toLocaleString())}</div></header>`,
    `<main>${turns}</main></body></html>`,
  ].join('')
}
