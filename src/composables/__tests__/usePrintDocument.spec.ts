import { afterEach, describe, expect, it, vi } from 'vitest'

import { usePrintDocument } from '@/composables/usePrintDocument'

function printFrame(): HTMLIFrameElement | null {
  return document.querySelector<HTMLIFrameElement>('iframe[data-print-frame]')
}

describe('usePrintDocument', (): void => {
  afterEach((): void => {
    document
      .querySelectorAll('iframe[data-print-frame]')
      .forEach((frame: Element): void => frame.remove())
    vi.useRealTimers()
  })

  it('loads the html into a hidden iframe and prints it once loaded', (): void => {
    const { printHtml } = usePrintDocument()

    printHtml({ html: '<p>hello</p>' })
    const frame: HTMLIFrameElement | null = printFrame()
    expect(frame).not.toBeNull()
    expect(frame?.srcdoc).toBe('<p>hello</p>')
    const print: ReturnType<typeof vi.fn> = vi.fn()
    Object.defineProperty(frame?.contentWindow, 'print', { value: print })

    frame?.dispatchEvent(new Event('load'))

    expect(print).toHaveBeenCalledTimes(1)
  })

  it('removes a previous print frame before creating a new one', (): void => {
    const { printHtml } = usePrintDocument()

    printHtml({ html: '<p>one</p>' })
    printHtml({ html: '<p>two</p>' })

    const frames: NodeListOf<HTMLIFrameElement> =
      document.querySelectorAll('iframe[data-print-frame]')
    expect(frames).toHaveLength(1)
    expect(frames[0]?.srcdoc).toBe('<p>two</p>')
  })
})
