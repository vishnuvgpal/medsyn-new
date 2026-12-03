/**
 * "Save as PDF" without a server: copy the part to save into a print-only
 * sheet and open the browser's print dialog, where the doctor chooses
 * "Save as PDF". Only that sheet prints; the rest of the app is hidden on
 * paper (see `.doctors-print-sheet` in main.scss).
 *
 * The sheet always prints in the light theme, whatever the app is showing.
 */

/** What can be saved: the open conversation, or the summary shown in the Summarise dialog. */
export type PrintablePart = 'chat' | 'summary'

const PART_SELECTORS: Record<PrintablePart, string> = {
  chat: '.doctors-message-list',
  summary: '.doctors-summarise-text',
}

/** Things that only make sense on screen: buttons, follow-up links and the live status line. */
const SCREEN_ONLY_SELECTOR: string = 'button, .doctors-follow-ups, .doctors-streaming-indicator, .doctors-message-alert'

const FOOTNOTE: string = 'Answers are AI-generated for licensed professionals only. Always verify before clinical use.'

/**
 * Build the print sheet and put the page into print mode.
 *
 * @returns A function that removes the sheet and restores the page, or null
 *   when there is nothing on screen to save.
 */
export function preparePrintSheet(params: { part: PrintablePart; title?: string }): (() => void) | null {
  const source: Element | null = document.querySelector(PART_SELECTORS[params.part])
  if (!source) {
    return null
  }

  const root: HTMLElement = document.documentElement
  const previousTheme: string | null = root.getAttribute('data-theme')
  const previousTitle: string = document.title

  const sheet: HTMLDivElement = document.createElement('div')
  sheet.className = 'doctors-print-sheet'

  const heading: HTMLDivElement = document.createElement('div')
  heading.className = 'doctors-print-sheet-head'
  const brand: HTMLSpanElement = document.createElement('span')
  brand.textContent = 'MedSyn'
  const printedOn: HTMLSpanElement = document.createElement('span')
  printedOn.textContent = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  heading.append(brand, printedOn)
  sheet.append(heading)

  if (params.title) {
    const title: HTMLHeadingElement = document.createElement('h1')
    title.className = 'doctors-print-sheet-title'
    title.textContent = params.title
    sheet.append(title)
  }

  const copy: Element = source.cloneNode(true) as Element
  copy.querySelectorAll(SCREEN_ONLY_SELECTOR).forEach((element: Element): void => element.remove())
  sheet.append(copy)

  const footnote: HTMLParagraphElement = document.createElement('p')
  footnote.className = 'doctors-print-sheet-foot'
  footnote.textContent = FOOTNOTE
  sheet.append(footnote)

  document.body.append(sheet)
  root.setAttribute('data-print', params.part)
  root.setAttribute('data-theme', 'light')
  if (params.title) {
    // Browsers offer the page title as the file name.
    document.title = params.title
  }

  return (): void => {
    sheet.remove()
    root.removeAttribute('data-print')
    if (previousTheme === null) {
      root.removeAttribute('data-theme')
    } else {
      root.setAttribute('data-theme', previousTheme)
    }
    document.title = previousTitle
  }
}

/**
 * Open the browser's print dialog on the chosen part.
 *
 * @returns False when there was nothing on screen to save.
 */
export function printAsPdf(params: { part: PrintablePart; title?: string }): boolean {
  const restore: (() => void) | null = preparePrintSheet(params)
  if (!restore) {
    return false
  }
  window.addEventListener('afterprint', restore, { once: true })
  window.print()
  return true
}
