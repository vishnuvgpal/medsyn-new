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

const SIDEBAR_COLLAPSED_KEY: string = 'medask_doctors_sidebar_collapsed'
const PATIENTS_SECTION_KEY: string = 'medask_doctors_menu_patients_collapsed'
const EVIDENCE_SECTION_KEY: string = 'medask_doctors_menu_evidence_collapsed'

/** A remembered menu choice. Storage can be missing or blocked; the menu then starts open. */
function readSavedFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

function saveFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // Not remembered on this browser; the choice still holds until the page reloads.
  }
}

export const useMedaskDoctorsUiStore = defineStore('medaskDoctorsUi', () => {
  const isMobileSidebarOpen = ref<boolean>(false)
  /** Wide screens only: the menu folded down to a narrow strip of icons. Remembered on this browser. */
  const isSidebarCollapsed = ref<boolean>(readSavedFlag(SIDEBAR_COLLAPSED_KEY))
  /** Which menu sections are folded. Only the lists fold; search and "new" stay. Remembered on this browser. */
  const isPatientsSectionCollapsed = ref<boolean>(readSavedFlag(PATIENTS_SECTION_KEY))
  const isEvidenceSectionCollapsed = ref<boolean>(readSavedFlag(EVIDENCE_SECTION_KEY))
  const isSearchOpen = ref<boolean>(false)
  const isUsageOpen = ref<boolean>(false)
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

  function toggleSidebarCollapsed(): void {
    isSidebarCollapsed.value = !isSidebarCollapsed.value
    saveFlag(SIDEBAR_COLLAPSED_KEY, isSidebarCollapsed.value)
  }

  function toggleMenuSection(section: 'patients' | 'evidence'): void {
    if (section === 'patients') {
      isPatientsSectionCollapsed.value = !isPatientsSectionCollapsed.value
      saveFlag(PATIENTS_SECTION_KEY, isPatientsSectionCollapsed.value)
      return
    }
    isEvidenceSectionCollapsed.value = !isEvidenceSectionCollapsed.value
    saveFlag(EVIDENCE_SECTION_KEY, isEvidenceSectionCollapsed.value)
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

  /** The usage dialog, opened from the account menu or the question box. */
  function openUsage(): void {
    isMobileSidebarOpen.value = false
    isUsageOpen.value = true
  }

  function closeUsage(): void {
    isUsageOpen.value = false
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
    title?: string
    isDismissible?: boolean
    durationMs?: number
  }): void {
    const toast: DoctorsToast = {
      id: nextToastId.value + 1,
      message: params.message,
      ...(params.tone ? { tone: params.tone } : {}),
      ...(params.action ? { action: params.action } : {}),
      ...(params.title ? { title: params.title } : {}),
      ...(params.isDismissible ? { isDismissible: true } : {}),
    }
    nextToastId.value = toast.id
    toastQueue.value = [...toastQueue.value, toast]

    // A toast with a button stays longer, so there is time to press it.
    window.setTimeout((): void => {
      dismissToast({ id: toast.id })
    }, params.durationMs ?? (params.action ? 5000 : 2200))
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
    isSidebarCollapsed,
    isPatientsSectionCollapsed,
    isEvidenceSectionCollapsed,
    isSearchOpen,
    isUsageOpen,
    searchMode,
    patientSheetPatientId,
    toastQueue,
    confirmDialog,
    searchState,
    openMobileSidebar,
    closeMobileSidebar,
    toggleMobileSidebar,
    toggleSidebarCollapsed,
    toggleMenuSection,
    openSearch,
    closeSearch,
    openUsage,
    closeUsage,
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
