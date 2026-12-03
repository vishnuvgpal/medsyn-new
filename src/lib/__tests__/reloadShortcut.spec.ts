import { describe, expect, it } from 'vitest'
import { isReloadShortcut } from '@/lib/reloadShortcut'
interface ShortcutCase {
  readonly label: string
  readonly keys: KeyboardEventInit
  readonly expected: boolean
}
const CASES: ShortcutCase[] = [
  { label: 'F5', keys: { key: 'F5' }, expected: true },
  { label: 'Ctrl+F5', keys: { key: 'F5', ctrlKey: true }, expected: true },
  { label: 'Ctrl+R', keys: { key: 'r', ctrlKey: true }, expected: true },
  {
    label: 'Ctrl+Shift+R',
    keys: { key: 'R', ctrlKey: true, shiftKey: true },
    expected: true,
  },
  { label: 'Cmd+R', keys: { key: 'r', metaKey: true }, expected: true },
  {
    label: 'Cmd+Shift+R',
    keys: { key: 'R', metaKey: true, shiftKey: true },
    expected: true,
  },
  { label: 'r', keys: { key: 'r' }, expected: false },
  { label: 'Shift+R', keys: { key: 'R', shiftKey: true }, expected: false },
  {
    label: 'Ctrl+Alt+R',
    keys: { key: 'r', ctrlKey: true, altKey: true },
    expected: false,
  },
  { label: 'Ctrl+T', keys: { key: 't', ctrlKey: true }, expected: false },
  { label: 'Enter', keys: { key: 'Enter' }, expected: false },
]
describe('a.3 A6 reload shortcuts', (): void => {
  it.each(CASES)(
    'recognizes $label as $expected',
    (shortcut: ShortcutCase): void => {
      expect(
        isReloadShortcut({
          keyboardEvent: new KeyboardEvent('keydown', shortcut.keys),
        }),
      ).toBe(shortcut.expected)
    },
  )
})
