/**
 * Splits an assistant answer into its prose body and the trailing
 * "What You Might Want to Ask Next" questions.
 *
 * The synthesis prompts (V1 structured, V2 conversational, V3 briefing) all
 * close their answer with a `**What You Might Want to Ask Next**` heading
 * followed by 2-3 standalone questions. V3 makes the section mandatory and
 * pins each question to a single `- ` list item precisely so this parser can
 * lift them out and the UI can render them as clickable prompts that
 * auto-submit as the next user message.
 *
 * The section is removed from the body so it is not rendered twice — once as
 * markdown text and once as buttons.
 */

/** Heading that opens the follow-up block: bold, plain, or a markdown heading (`## …`). */
const FOLLOW_UP_HEADING_PATTERN: RegExp =
  /^\s*(?:#{1,6}\s+)?(?:\*\*|__)?\s*what you might want to ask next\s*(?:\*\*|__)?\s*:?\s*$/i

/** A markdown list item: `- `, `* `, `+ `, `1. `, or `1) `. */
const LIST_ITEM_PATTERN: RegExp = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/

/** Any other fully-bolded line — i.e. the next section heading. */
const BOLD_HEADING_PATTERN: RegExp = /^\s*(?:\*\*|__).+(?:\*\*|__)\s*:?\s*$/

/** An ATX markdown heading (`#`, `##`, …) — also ends the block. */
const ATX_HEADING_PATTERN: RegExp = /^\s*#{1,6}\s+/

/**
 * Defensive upper bound. The prompt asks for 2-3; a runaway generation must
 * not flood the chat with dozens of buttons.
 */
export const MAX_FOLLOW_UP_QUESTIONS: number = 5

export interface DoctorsAnswerSections {
  /** The answer with the follow-up block removed, ready for markdown render. */
  body: string
  /** Plain-text questions, in the order the model emitted them. */
  followUpQuestions: string[]
}

/**
 * Split an assistant answer into body prose and follow-up questions.
 *
 * @param params.content - Raw assistant markdown (may be empty or mid-stream).
 * @returns The body without the follow-up block, plus the extracted questions.
 *   When no follow-up heading is present the body is the content unchanged and
 *   `followUpQuestions` is empty.
 */
export function splitFollowUpQuestions(params: { content: string }): DoctorsAnswerSections {
  const content: string = params.content ?? ''
  const lines: string[] = content.split('\n')
  const headingIndex: number = lines.findIndex((line: string): boolean =>
    FOLLOW_UP_HEADING_PATTERN.test(line),
  )

  if (headingIndex === -1) {
    return { body: content, followUpQuestions: [] }
  }

  const questions: string[] = collectQuestions({ lines: lines.slice(headingIndex + 1) })
  if (questions.length === 0) {
    // A heading with nothing usable under it (typically mid-stream) — leave
    // the answer untouched rather than truncating a still-growing message.
    return { body: content, followUpQuestions: [] }
  }

  return {
    body: lines.slice(0, headingIndex).join('\n').trimEnd(),
    followUpQuestions: questions,
  }
}

/**
 * Read list items following the heading until the next section starts.
 *
 * @param params.lines - Lines after the follow-up heading.
 * @returns Cleaned question strings, capped at `MAX_FOLLOW_UP_QUESTIONS`.
 */
function collectQuestions(params: { lines: string[] }): string[] {
  const questions: string[] = []

  for (const line of params.lines) {
    if (line.trim() === '') {
      continue
    }
    if (ATX_HEADING_PATTERN.test(line) || BOLD_HEADING_PATTERN.test(line)) {
      break
    }
    const match: RegExpMatchArray | null = line.match(LIST_ITEM_PATTERN)
    if (!match) {
      break
    }
    const question: string = stripInlineMarkdown({ text: match[1] ?? '' })
    if (question) {
      questions.push(question)
    }
    if (questions.length >= MAX_FOLLOW_UP_QUESTIONS) {
      break
    }
  }

  return questions
}

/**
 * Strip the emphasis / code markers a model may wrap a question in.
 *
 * The result is sent verbatim as the next user message, so it must be plain
 * text — a question submitted as `**What is the dose?**` would be echoed with
 * the asterisks in the user bubble.
 *
 * @param params.text - One list item's content.
 * @returns The same text without `*`, `_`, or backtick emphasis markers.
 */
function stripInlineMarkdown(params: { text: string }): string {
  return (
    params.text
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/__(.+?)__/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      // Word-boundary-anchored so `snake_case_terms` survive unmangled —
      // markdown only treats `_` as emphasis at a word boundary.
      .replace(/(?<!\w)_(.+?)_(?!\w)/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .trim()
  )
}
