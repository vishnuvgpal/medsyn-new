import { getCurrentInstance, onBeforeUnmount, ref } from 'vue'

/**
 * Drag-to-resize state for the desktop sidebar.
 *
 * Owns the sidebar width (in px), clamps it to a sensible range, persists the
 * last width to localStorage, and exposes a `startResize` pointer handler for a
 * drag handle. Widening the sidebar reveals more of each conversation title,
 * which the sidebar item truncates with CSS ellipsis.
 */

const STORAGE_KEY: string = 'medask_doctors_sidebar_width'
const MIN_WIDTH: number = 208 // 13rem
const MAX_WIDTH: number = 480 // 30rem
const DEFAULT_WIDTH: number = 280 // 17.5rem

function clampWidth(width: number): number {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)))
}

function readStoredWidth(): number {
  const raw: string | null = localStorage.getItem(STORAGE_KEY)
  const parsed: number = raw === null ? DEFAULT_WIDTH : Number(raw)
  return clampWidth(Number.isFinite(parsed) ? parsed : DEFAULT_WIDTH)
}

export function useResizableSidebar() {
  const sidebarWidth = ref<number>(readStoredWidth())
  const isResizing = ref<boolean>(false)

  let activeMove: ((event: PointerEvent) => void) | null = null
  let activeUp: ((event: PointerEvent) => void) | null = null

  function detachListeners(): void {
    if (activeMove) {
      window.removeEventListener('pointermove', activeMove)
    }
    if (activeUp) {
      window.removeEventListener('pointerup', activeUp)
    }
    activeMove = null
    activeUp = null
  }

  function startResize(event: PointerEvent): void {
    event.preventDefault()
    isResizing.value = true
    const startX: number = event.clientX
    const startWidth: number = sidebarWidth.value

    activeMove = (moveEvent: PointerEvent): void => {
      sidebarWidth.value = clampWidth(startWidth + (moveEvent.clientX - startX))
    }
    activeUp = (): void => {
      isResizing.value = false
      localStorage.setItem(STORAGE_KEY, String(sidebarWidth.value))
      detachListeners()
    }

    window.addEventListener('pointermove', activeMove)
    window.addEventListener('pointerup', activeUp)
  }

  if (getCurrentInstance()) {
    onBeforeUnmount((): void => {
      detachListeners()
    })
  }

  return {
    sidebarWidth,
    isResizing,
    startResize,
  }
}
