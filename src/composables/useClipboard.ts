/**
 * Clipboard composable wrapping the async Clipboard API.
 *
 * Returns a single `copyText` action that callers await to learn whether the
 * write succeeded, so the UI can show the right toast ("copied" vs "nothing to
 * copy" vs "copy failed"). Blank text is treated as a no-op failure.
 */
export function useClipboard() {
  /**
   * Copy text to the system clipboard.
   *
   * @param text - The text to copy. Empty/whitespace-only text is rejected.
   * @returns True when the write succeeded, false when there was nothing to copy
   *   or the Clipboard API was unavailable/denied.
   */
  async function copyText(text: string): Promise<boolean> {
    const trimmed: string = text?.trim() ?? ''
    if (!trimmed) {
      return false
    }
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }

  return { copyText }
}
