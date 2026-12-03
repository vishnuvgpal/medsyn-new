import { beforeEach, describe, expect, it } from 'vitest'

import { useResizableSidebar } from '@/composables/useResizableSidebar'

const STORAGE_KEY: string = 'medask_doctors_sidebar_width'
const MIN_WIDTH: number = 208
const MAX_WIDTH: number = 480

function dragBy(startResize: (event: PointerEvent) => void, deltaX: number): void {
  startResize({ clientX: 300, preventDefault: (): void => undefined } as unknown as PointerEvent)
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: 300 + deltaX }))
  window.dispatchEvent(new PointerEvent('pointerup', { clientX: 300 + deltaX }))
}

describe('useResizableSidebar', (): void => {
  beforeEach((): void => {
    localStorage.clear()
  })

  it('reads a clamped width from storage on init', (): void => {
    localStorage.setItem(STORAGE_KEY, '9999')

    const { sidebarWidth } = useResizableSidebar()

    expect(sidebarWidth.value).toBe(MAX_WIDTH)
  })

  it('widens the sidebar while dragging right and persists on release', (): void => {
    const { sidebarWidth, startResize } = useResizableSidebar()
    const startWidth: number = sidebarWidth.value

    dragBy(startResize, 60)

    expect(sidebarWidth.value).toBe(startWidth + 60)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(String(startWidth + 60))
  })

  it('clamps the width to the minimum when dragging far left', (): void => {
    const { sidebarWidth, startResize } = useResizableSidebar()

    dragBy(startResize, -1000)

    expect(sidebarWidth.value).toBe(MIN_WIDTH)
  })

  it('toggles isResizing across the drag lifecycle', (): void => {
    const { isResizing, startResize } = useResizableSidebar()
    expect(isResizing.value).toBe(false)

    startResize({ clientX: 300, preventDefault: (): void => undefined } as unknown as PointerEvent)
    expect(isResizing.value).toBe(true)

    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 300 }))
    expect(isResizing.value).toBe(false)
  })
})
