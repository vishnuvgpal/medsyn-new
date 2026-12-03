import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useClipboard } from '@/composables/useClipboard'

describe('useClipboard', (): void => {
  beforeEach((): void => {
    vi.restoreAllMocks()
  })

  afterEach((): void => {
    vi.unstubAllGlobals()
  })

  function stubClipboard(writeText: () => Promise<void>): void {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn(writeText) } })
  }

  it('writes non-empty text and returns true on success', async (): Promise<void> => {
    const writeText = vi.fn(async (): Promise<void> => undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    const { copyText } = useClipboard()
    const result: boolean = await copyText('the answer')

    expect(result).toBe(true)
    expect(writeText).toHaveBeenCalledWith('the answer')
  })

  it('returns false for empty/whitespace text without touching the clipboard', async (): Promise<void> => {
    const writeText = vi.fn(async (): Promise<void> => undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    const { copyText } = useClipboard()
    const result: boolean = await copyText('   ')

    expect(result).toBe(false)
    expect(writeText).not.toHaveBeenCalled()
  })

  it('returns false when the clipboard write is rejected/unavailable', async (): Promise<void> => {
    stubClipboard(async (): Promise<void> => {
      throw new Error('denied')
    })

    const { copyText } = useClipboard()
    const result: boolean = await copyText('the answer')

    expect(result).toBe(false)
  })
})
