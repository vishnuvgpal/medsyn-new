import { ref } from 'vue'
import { defineStore } from 'pinia'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import type {
  DoctorSearchState,
  DoctorsConfirmDialogState,
  DoctorsSearchResult,
  DoctorsToast,
  DoctorsToastAction,
} from '@/types/medaskDoctors'

export const useMedaskDoctorsUiStore = defineStore('medaskDoctorsUi', () => {
  const isMobileSidebarOpen = ref<boolean>(false)
  const isSearchOpen = ref<boolean>(false)
  const toastQueue = ref<DoctorsToast[]>([])
  const confirmDialog = ref<DoctorsConfirmDialogState | null>(null)
  const searchState = ref<DoctorSearchState>({
    query: '',
    focused_index: 0,
    results: [],
  })
  const nextToastId = ref<number>(0)

  function openMobileSidebar(): void {
    isMobileSidebarOpen.value = true
  }

  function closeMobileSidebar(): void {
    isMobileSidebarOpen.value = false
  }

  function toggleMobileSidebar(): void {
    isMobileSidebarOpen.value = !isMobileSidebarOpen.value
  }

  function openSearch(): void {
    isSearchOpen.value = true
  }

  function closeSearch(): void {
    isSearchOpen.value = false
  }

  async function updateSearchQuery(params: { query: string }): Promise<void> {
    const trimmed: string = params.query.trim()
    const results: DoctorsSearchResult[] = trimmed
      ? await medaskDoctorsApiClient.search({ query: trimmed })
      : []
    searchState.value = {
      ...searchState.value,
      query: params.query,
      focused_index: 0,
      results,
    }
  }

  function focusNextSearchResult(): void {
    const nextIndex: number = Math.min(
      searchState.value.focused_index + 1,
      Math.max(searchState.value.results.length - 1, 0),
    )
    searchState.value = {
      ...searchState.value,
      focused_index: nextIndex,
    }
  }

  function focusPreviousSearchResult(): void {
    const nextIndex: number = Math.max(searchState.value.focused_index - 1, 0)
    searchState.value = {
      ...searchState.value,
      focused_index: nextIndex,
    }
  }

  function focusSearchResult(params: { index: number }): void {
    searchState.value = {
      ...searchState.value,
      focused_index: params.index,
    }
  }

  function showToast(params: {
    message: string
    tone?: DoctorsToast['tone']
    action?: DoctorsToastAction
  }): void {
    const toast: DoctorsToast = {
      id: nextToastId.value + 1,
      message: params.message,
      ...(params.tone ? { tone: params.tone } : {}),
      ...(params.action ? { action: params.action } : {}),
    }
    nextToastId.value = toast.id
    toastQueue.value = [...toastQueue.value, toast]

    // A toast with a button stays longer, so there is time to press it.
    window.setTimeout((): void => {
      dismissToast({ id: toast.id })
    }, params.action ? 5000 : 2200)
  }

  function dismissToast(params: { id: number }): void {
    toastQueue.value = toastQueue.value.filter(
      (toast: DoctorsToast): boolean => toast.id !== params.id,
    )
  }

  function openConfirmDialog(params: DoctorsConfirmDialogState): void {
    confirmDialog.value = params
  }

  function closeConfirmDialog(): void {
    confirmDialog.value = null
  }

  return {
    isMobileSidebarOpen,
    isSearchOpen,
    toastQueue,
    confirmDialog,
    searchState,
    openMobileSidebar,
    closeMobileSidebar,
    toggleMobileSidebar,
    openSearch,
    closeSearch,
    updateSearchQuery,
    focusNextSearchResult,
    focusPreviousSearchResult,
    focusSearchResult,
    showToast,
    dismissToast,
    openConfirmDialog,
    closeConfirmDialog,
  }
})
