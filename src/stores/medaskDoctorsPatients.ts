import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { defineStore } from 'pinia'

import { MedaskDoctorsApiError, medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { createLocalId } from '@/lib/localId'
import type {
  DoctorsPatient,
  DoctorsPatientChat,
  DoctorsPatientForm,
  DoctorsPatientReport,
  DoctorsPatientVisit,
  DoctorsPatientVisitForm,
} from '@/types/medaskDoctorsPatients'

export type DoctorsPatientsLoadState = 'idle' | 'loading' | 'loaded' | 'failed'
export type DoctorsPatientLoadState = 'idle' | 'loading' | 'loaded' | 'missing' | 'failed'

function reportKindOf(fileName: string): DoctorsPatientReport['kind'] {
  const extension: string = fileName.split('.').pop()?.toLowerCase() ?? ''
  if (extension === 'pdf') return 'pdf'
  if (extension === 'docx') return 'doc'
  return 'image'
}

function sizeLabelOf(file: File): string {
  const kind: string = reportKindOf(file.name) === 'image' ? 'Image' : (file.name.split('.').pop() ?? '').toUpperCase()
  const size: string =
    file.size < 1024 * 1024
      ? `${Math.max(1, Math.round(file.size / 1024))} KB`
      : `${(file.size / (1024 * 1024)).toFixed(1)} MB`
  return `${kind} · ${size}`
}

/**
 * Patients the signed-in doctor keeps, and the one patient currently open.
 * Screens read from here; every server call for the patient layer goes through this store.
 */
export const useMedaskDoctorsPatientsStore = defineStore('medaskDoctorsPatients', () => {
  const patients: Ref<DoctorsPatient[]> = ref<DoctorsPatient[]>([])
  const listState: Ref<DoctorsPatientsLoadState> = ref<DoctorsPatientsLoadState>('idle')
  const activePatient: Ref<DoctorsPatient | null> = ref<DoctorsPatient | null>(null)
  const activePatientState: Ref<DoctorsPatientLoadState> = ref<DoctorsPatientLoadState>('idle')
  const isSaving: Ref<boolean> = ref<boolean>(false)

  const patientCount: ComputedRef<number> = computed<number>((): number => patients.value.length)

  // Chats that belong to a patient. The menu lists these under the patient and
  // keeps them out of the general history.
  const patientChatIds: Ref<Set<string>> = ref<Set<string>>(new Set<string>())

  function rememberPatientChats(list: readonly DoctorsPatient[]): void {
    const known: Set<string> = new Set<string>(patientChatIds.value)
    list.forEach((patient: DoctorsPatient): void => {
      patient.chats.forEach((chat: DoctorsPatientChat): void => {
        known.add(chat.id)
      })
    })
    patientChatIds.value = known
  }

  function markPatientChat(params: { conversationId: string }): void {
    if (!patientChatIds.value.has(params.conversationId)) {
      patientChatIds.value = new Set<string>([...patientChatIds.value, params.conversationId])
    }
  }

  function isPatientChat(conversationId: string): boolean {
    return patientChatIds.value.has(conversationId)
  }

  async function loadPatients(): Promise<void> {
    if (listState.value !== 'loaded') listState.value = 'loading'
    try {
      patients.value = await medaskDoctorsApiClient.patients.list()
      rememberPatientChats(patients.value)
      listState.value = 'loaded'
    } catch {
      listState.value = 'failed'
    }
  }

  async function loadPatient(params: { patientId: string }): Promise<void> {
    if (activePatient.value?.id !== params.patientId) {
      activePatient.value = patients.value.find(
        (patient: DoctorsPatient): boolean => patient.id === params.patientId,
      ) ?? null
    }
    activePatientState.value = activePatient.value ? 'loaded' : 'loading'
    try {
      activePatient.value = await medaskDoctorsApiClient.patients.get(params.patientId)
      rememberPatientChats([activePatient.value])
      activePatientState.value = 'loaded'
      // A report that was still being read when the page was last open is followed again.
      activePatient.value.reports
        .filter((report: DoctorsPatientReport): boolean => report.status === 'processing')
        .forEach((report: DoctorsPatientReport): void => {
          void followReportUntilRead({ patientId: params.patientId, reportId: report.id })
        })
    } catch (error: unknown) {
      activePatient.value = null
      activePatientState.value =
        error instanceof MedaskDoctorsApiError && error.status === 404 ? 'missing' : 'failed'
    }
  }

  function replacePatient(patient: DoctorsPatient): void {
    activePatient.value = patient
    const index: number = patients.value.findIndex(
      (candidate: DoctorsPatient): boolean => candidate.id === patient.id,
    )
    if (index === -1) patients.value = [patient, ...patients.value]
    else patients.value.splice(index, 1, patient)
  }

  async function createPatient(params: { form: DoctorsPatientForm }): Promise<DoctorsPatient> {
    isSaving.value = true
    try {
      const created: DoctorsPatient = await medaskDoctorsApiClient.patients.create(params.form)
      replacePatient(created)
      return created
    } finally {
      isSaving.value = false
    }
  }

  async function updatePatient(params: { patientId: string; form: DoctorsPatientForm }): Promise<void> {
    isSaving.value = true
    try {
      replacePatient(await medaskDoctorsApiClient.patients.update({ patientId: params.patientId, body: params.form }))
    } finally {
      isSaving.value = false
    }
  }

  async function deletePatient(params: { patientId: string }): Promise<void> {
    await medaskDoctorsApiClient.patients.remove(params.patientId)
    patients.value = patients.value.filter(
      (patient: DoctorsPatient): boolean => patient.id !== params.patientId,
    )
    if (activePatient.value?.id === params.patientId) {
      activePatient.value = null
      activePatientState.value = 'idle'
    }
  }

  function patchReport(params: { reportId: string; change: Partial<DoctorsPatientReport> }): void {
    const patient: DoctorsPatient | null = activePatient.value
    if (!patient) return
    patient.reports = patient.reports.map(
      (report: DoctorsPatientReport): DoctorsPatientReport =>
        report.id === params.reportId ? { ...report, ...params.change } : report,
    )
  }

  // Files still waiting to reach the server, by row, so "Retry" can send the same file again.
  const pendingReportFiles: Map<string, File> = new Map<string, File>()

  /**
   * Upload one report for the open patient. The row appears at once as
   * "uploading", moves to "reading" when the server has the file, and settles
   * as ready, failed or unreadable.
   */
  async function uploadReport(params: { patientId: string; file: File }): Promise<void> {
    const patient: DoctorsPatient | null = activePatient.value
    if (!patient || patient.id !== params.patientId) return
    const placeholderId: string = createLocalId({ prefix: 'report' })
    pendingReportFiles.set(placeholderId, params.file)
    patient.reports = [
      {
        id: placeholderId,
        title: params.file.name,
        kind: reportKindOf(params.file.name),
        sizeLabel: sizeLabelOf(params.file),
        uploadedLabel: 'Uploaded just now',
        status: 'uploading',
        progress: 0,
      },
      ...patient.reports,
    ]
    await sendReport({ patientId: params.patientId, rowId: placeholderId, file: params.file })
  }

  /** Send the same file again after a failed upload. */
  async function retryReport(params: { patientId: string; reportId: string }): Promise<void> {
    const file: File | undefined = pendingReportFiles.get(params.reportId)
    if (!file) return
    patchReport({ reportId: params.reportId, change: { status: 'uploading', progress: 0 } })
    await sendReport({ patientId: params.patientId, rowId: params.reportId, file })
  }

  async function sendReport(params: { patientId: string; rowId: string; file: File }): Promise<void> {
    try {
      const uploaded: DoctorsPatientReport = await medaskDoctorsApiClient.patients.uploadReport({
        patientId: params.patientId,
        file: params.file,
        onProgress: (percent: number): void => patchReport({ reportId: params.rowId, change: { progress: percent } }),
      })
      pendingReportFiles.delete(params.rowId)
      patchReport({ reportId: params.rowId, change: { ...uploaded } })
      if (uploaded.status === 'processing') {
        void followReportUntilRead({ patientId: params.patientId, reportId: uploaded.id })
      }
    } catch {
      patchReport({ reportId: params.rowId, change: { status: 'failed' } })
    }
  }

  /** Ask the server every few seconds until it has finished reading the report. */
  async function followReportUntilRead(params: { patientId: string; reportId: string }): Promise<void> {
    for (let attempt: number = 0; attempt < 40; attempt += 1) {
      await new Promise<void>((resolve: () => void): void => {
        window.setTimeout(resolve, 3000)
      })
      if (activePatient.value?.id !== params.patientId) return
      try {
        const report: DoctorsPatientReport = await medaskDoctorsApiClient.patients.getReport(params)
        patchReport({ reportId: params.reportId, change: report })
        if (report.status !== 'processing') return
      } catch {
        return
      }
    }
  }

  async function removeReport(params: { patientId: string; reportId: string }): Promise<void> {
    const report: DoctorsPatientReport | undefined = activePatient.value?.reports.find(
      (candidate: DoctorsPatientReport): boolean => candidate.id === params.reportId,
    )
    // A row that never reached the server (still uploading, or failed) is only on this screen.
    if (report && report.status !== 'uploading' && report.status !== 'failed') {
      await medaskDoctorsApiClient.patients.removeReport(params)
    }
    pendingReportFiles.delete(params.reportId)
    if (activePatient.value) {
      activePatient.value.reports = activePatient.value.reports.filter(
        (candidate: DoctorsPatientReport): boolean => candidate.id !== params.reportId,
      )
    }
  }

  async function saveVisit(params: {
    patientId: string
    visitId?: string
    form: DoctorsPatientVisitForm
  }): Promise<void> {
    isSaving.value = true
    try {
      const saved: DoctorsPatientVisit = await medaskDoctorsApiClient.patients.saveVisit({
        patientId: params.patientId,
        visitId: params.visitId,
        body: params.form,
      })
      const patient: DoctorsPatient | null = activePatient.value
      // A recording can be saved after the doctor has moved to another patient's page.
      if (!patient || patient.id !== params.patientId) return
      patient.visits = params.visitId
        ? patient.visits.map((visit: DoctorsPatientVisit): DoctorsPatientVisit => (visit.id === saved.id ? saved : visit))
        : [saved, ...patient.visits]
    } finally {
      isSaving.value = false
    }
  }

  async function removeVisit(params: { patientId: string; visitId: string }): Promise<void> {
    await medaskDoctorsApiClient.patients.removeVisit(params)
    if (activePatient.value) {
      activePatient.value.visits = activePatient.value.visits.filter(
        (visit: DoctorsPatientVisit): boolean => visit.id !== params.visitId,
      )
    }
  }

  async function createChat(params: { patientId: string }): Promise<string> {
    const created: { conversation_id: string } = await medaskDoctorsApiClient.patients.createChat(params.patientId)
    markPatientChat({ conversationId: created.conversation_id })
    return created.conversation_id
  }

  /** A patient chat is a conversation, so it is deleted the same way as any other. */
  async function removeChat(params: { patientId: string; chatId: string }): Promise<void> {
    await medaskDoctorsApiClient.conversations.remove({ conversationId: params.chatId })
    if (activePatient.value?.id === params.patientId) {
      activePatient.value.chats = activePatient.value.chats.filter(
        (chat: DoctorsPatientChat): boolean => chat.id !== params.chatId,
      )
    }
  }

  /** Forget everything when the doctor signs out. */
  function reset(): void {
    patients.value = []
    listState.value = 'idle'
    activePatient.value = null
    activePatientState.value = 'idle'
    pendingReportFiles.clear()
    patientChatIds.value = new Set<string>()
  }

  return {
    patients,
    listState,
    activePatient,
    activePatientState,
    isSaving,
    patientCount,
    isPatientChat,
    markPatientChat,
    loadPatients,
    loadPatient,
    createPatient,
    updatePatient,
    deletePatient,
    uploadReport,
    retryReport,
    removeReport,
    saveVisit,
    removeVisit,
    createChat,
    removeChat,
    reset,
  }
})
