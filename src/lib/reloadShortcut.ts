/** Keyboard input to the reload-shortcut rule. */
export interface ReloadShortcutOptions {
  readonly keyboardEvent: KeyboardEvent
}
/** Recognize browser reload shortcuts without taking over ordinary typing.
 * @param options - Window keydown event.
 * @returns True for F5 with any modifier, or Ctrl/Cmd+R without Alt.
 */
export function isReloadShortcut(options: ReloadShortcutOptions): boolean {
  const { key, ctrlKey, metaKey, altKey } = options.keyboardEvent
  if (key === 'F5') return true
  if (altKey) return false
  return (ctrlKey || metaKey) && key.toLowerCase() === 'r'
}
