/**
 * Print an HTML document through a hidden iframe so the browser's print
 * dialog ("Save as PDF") shows only that document, not the app chrome.
 *
 * An iframe rather than `window.open` avoids popup blockers and leaves the
 * doctor on the chat page.
 */
const PRINT_FRAME_ATTRIBUTE: string = 'data-print-frame'

/**
 * Remove any frame left by an earlier print so frames never accumulate.
 */
function removeExistingPrintFrames(): void {
  document
    .querySelectorAll(`iframe[${PRINT_FRAME_ATTRIBUTE}]`)
    .forEach((frame: Element): void => frame.remove())
}

/**
 * Create the off-screen frame that hosts the printable document.
 *
 * @param params.html - The complete document to load.
 * @returns The attached iframe.
 */
function createPrintFrame(params: { readonly html: string }): HTMLIFrameElement {
  const frame: HTMLIFrameElement = document.createElement('iframe')
  frame.setAttribute(PRINT_FRAME_ATTRIBUTE, '')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.cssText =
    'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;'
  frame.srcdoc = params.html
  document.body.appendChild(frame)
  return frame
}

/**
 * Composable exposing `printHtml`.
 *
 * @returns `printHtml({ html })` — opens the print dialog for that document.
 */
export function usePrintDocument() {
  /**
   * Load the document into a hidden frame and open the print dialog once it
   * has rendered. The frame is kept until the next print because some
   * browsers return from `print()` before the dialog has read the document.
   *
   * @param params.html - The complete HTML document to print.
   */
  function printHtml(params: { readonly html: string }): void {
    removeExistingPrintFrames()
    const frame: HTMLIFrameElement = createPrintFrame(params)
    frame.addEventListener(
      'load',
      (): void => {
        frame.contentWindow?.focus()
        frame.contentWindow?.print()
      },
      { once: true },
    )
  }

  return { printHtml }
}
