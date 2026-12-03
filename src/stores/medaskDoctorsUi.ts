import { ref } from 'vue'
import { defineStore } from 'pinia'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import type { DoctorsPatient } from '@/types/medaskDoctorsPatients'
import type {
  DoctorSearchState,
  DoctorsConfirmDialogState,
  DoctorsSearchMode,
  DoctorsSearchResult,
  DoctorsToast,
  DoctorsToastAction,
} from '@/types/medaskDoctors'

export const useMedaskDoctorsUiStore = defineStore('medaskDoctorsUi', () => {
  const isMobileSidebarOpen = ref<boolean>(false)
  const isSearchOpen = ref<boolean>(false)
  const searchMode = ref<DoctorsSearchMode>('evidence')
  /** The patient whose pop-up is open, or null. */
  const patientSheetPatientId = ref<string | null>(null)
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

  /** Opens "Search evidence" unless asked for "Search patients". Each opening starts empty. */
  function openSearch(params: { mode?: DoctorsSearchMode } = {}): void {
    searchMode.value = params.mode ?? 'evidence'
    searchState.value = { query: '', focused_index: 0, results: [] }
    isSearchOpen.value = true
  }

  function closeSearch(): void {
    isSearchOpen.value = false
  }

  /** The patient pop-up: one patient's chats, opened from the menu or from "Search patients". */
  function openPatientSheet(params: { patientId: string }): void {
    patientSheetPatientId.value = params.patientId
  }

  function closePatientSheet(): void {
    patientSheetPatientId.value = null
  }

  /**
   * Patients are searched among the doctor's own patients, by name or condition.
   * (For very long lists this should become a server search in the patient layer.)
   */
  async function searchPatients(query: string): Promise<DoctorsSearchResult[]> {
    const patientsStore = useMedaskDoctorsPatientsStore()
    if (patientsStore.listState === 'idle' || patientsStore.listState === 'failed') {
      await patientsStore.loadPatients()
    }
    const wanted: string = query.toLowerCase()
    return patientsStore.patients
      .filter(
        (patient: DoctorsPatient): boolean =>
          wanted === '' ||
          patient.name.toLowerCase().includes(wanted) ||
          patient.primaryConditions.join(' ').toLowerCase().includes(wanted),
      )
      .map((patient: DoctorsPatient): DoctorsSearchResult => ({
        type: 'patient',
        id: patient.id,
        title: patient.name,
        meta: `${patient.oneLineSummary} · ${patient.chats.length} ${patient.chats.length === 1 ? 'chat' : 'chats'}`,
        initials: patient.initials,
        avatar_tone: patient.avatarTone,
      }))
  }

  /** Evidence chats only: anything about a patient is dropped, whatever the server returns. */
  async function searchEvidence(query: string): Promise<DoctorsSearchResult[]> {
    if (query === '') {
      return []
    }
    const patientsStore = useMedaskDoctorsPatientsStore()
    const results: DoctorsSearchResult[] = await medaskDoctorsApiClient.search({ query })
    return results.filter(
      (result: DoctorsSearchResult): boolean =>
        result.type === 'chat' && !patientsStore.isPatientChat(result.id),
    )
  }

  async function updateSearchQuery(params: { query: string }): Promise<void> {
    const trimmed: string = params.query.trim()
    const mode: DoctorsSearchMode = searchMode.value
    const results: DoctorsSearchResult[] =
      mode === 'patients' ? await searchPatients(trimmed) : await searchEvidence(trimmed)
    // The doctor may have switched search while this one was on its way.
    if (mode !== searchMode.value) {
      return
    }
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
    searchMode,
    patientSheetPatientId,
    toastQueue,
    confirmDialog,
    searchState,
    openMobileSidebar,
    closeMobileSidebar,
    toggleMobileSidebar,
    openSearch,
    closeSearch,
    openPatientSheet,
    closePatientSheet,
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
