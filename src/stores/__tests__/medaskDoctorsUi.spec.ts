import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsSearchResult } from '@/types/medaskDoctors'

function chatResult(id: string, title: string): DoctorsSearchResult {
  return { type: 'chat', id, title, meta: 'Today' }
}

describe('useMedaskDoctorsUiStore', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('keeps a toast with a button on screen longer, and carries its tone', (): void => {
    vi.useFakeTimers()
    const store = useMedaskDoctorsUiStore()
    const retry = vi.fn()

    store.showToast({ message: 'Copied' })
    store.showToast({ message: 'Could not delete', tone: 'error', action: { label: 'Retry', run: retry } })
    expect(store.toastQueue[1]).toMatchObject({ tone: 'error', action: { label: 'Retry' } })

    vi.advanceTimersByTime(2300)
    expect(store.toastQueue.map((toast): string => toast.message)).toEqual(['Could not delete'])
    vi.advanceTimersByTime(3000)
    expect(store.toastQueue).toEqual([])
    vi.useRealTimers()
  })

  it('opens and closes the mobile sidebar', (): void => {
    const store = useMedaskDoctorsUiStore()

    store.openMobileSidebar()
    expect(store.isMobileSidebarOpen).toBe(true)

    store.closeMobileSidebar()
    expect(store.isMobileSidebarOpen).toBe(false)
  })

  it('loads backend search results and resets focus index on query update', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient, 'search').mockResolvedValue([chatResult('c1', 'Hypertension review')])

    const store = useMedaskDoctorsUiStore()
    await store.updateSearchQuery({ query: 'hyper' })

    expect(store.searchState.query).toBe('hyper')
    expect(store.searchState.focused_index).toBe(0)
    expect(store.searchState.results[0]?.type).toBe('chat')
    expect(store.searchState.results[0]?.title).toBe('Hypertension review')
  })

  it('returns no results and skips the backend for a blank query', async (): Promise<void> => {
    const searchSpy = vi.spyOn(medaskDoctorsApiClient, 'search').mockResolvedValue([])

    const store = useMedaskDoctorsUiStore()
    await store.updateSearchQuery({ query: '   ' })

    expect(searchSpy).not.toHaveBeenCalled()
    expect(store.searchState.results).toEqual([])
  })

  it('moves search focus forward and backward within bounds', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient, 'search').mockResolvedValue([
      chatResult('c1', 'One'),
      chatResult('c2', 'Two'),
      chatResult('c3', 'Three'),
    ])

    const store = useMedaskDoctorsUiStore()
    await store.updateSearchQuery({ query: 'note' })

    store.focusNextSearchResult()
    store.focusNextSearchResult()
    expect(store.searchState.focused_index).toBe(2)

    store.focusPreviousSearchResult()
    store.focusPreviousSearchResult()
    store.focusPreviousSearchResult()
    expect(store.searchState.focused_index).toBe(0)
  })

  it('adds and dismisses toast messages', (): void => {
    const store = useMedaskDoctorsUiStore()

    store.showToast({ message: 'Copied to clipboard' })
    expect(store.toastQueue).toHaveLength(1)
    expect(store.toastQueue[0]?.message).toBe('Copied to clipboard')

    store.dismissToast({ id: store.toastQueue[0]!.id })
    expect(store.toastQueue).toHaveLength(0)
  })
})
