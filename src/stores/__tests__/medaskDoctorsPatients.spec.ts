import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { MedaskDoctorsApiError, medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import type {
  DoctorsPatient,
  DoctorsPatientReport,
  DoctorsPatientVisit,
} from '@/types/medaskDoctorsPatients'

function patientFixture(overrides: Partial<DoctorsPatient> = {}): DoctorsPatient {
  return {
    id: 'patient-1',
    initials: 'RK',
    avatarTone: 'navy',
    name: 'Ravi Kumar',
    age: 58,
    sex: 'M',
    mrn: '10442',
    addedLabel: 'Added Feb 2026',
    primaryConditions: ['Type 2 Diabetes'],
    secondaryConditions: [],
    importantNotes: '',
    reports: [],
    visits: [],
    chats: [{ id: 'chat-a', title: 'HbA1c trend', preview: 'Preview', timeLabel: '2 hours ago' }],
    lastSeenLabel: 'Seen 2 days ago',
    oneLineSummary: '58M · T2DM',
    ...overrides,
  }
}

function reportFixture(overrides: Partial<DoctorsPatientReport> = {}): DoctorsPatientReport {
  return {
    id: 'report-server-1',
    title: 'Echo.pdf',
    kind: 'pdf',
    sizeLabel: 'PDF · 1 KB',
    uploadedLabel: 'Uploaded today',
    status: 'ready',
    progress: 100,
    ...overrides,
  }
}

function visitFixture(overrides: Partial<DoctorsPatientVisit> = {}): DoctorsPatientVisit {
  return {
    id: 'visit-1',
    date: '2026-12-03',
    dateLabel: 'Dec 3, 2026',
    relativeLabel: 'Just now',
    notes: 'BP 148/92',
    plan: null,
    attachments: [],
    ...overrides,
  }
}

describe('useMedaskDoctorsPatientsStore', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  afterEach((): void => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('loads the list and reports a failed load so the screen can offer Retry', async (): Promise<void> => {
    const list = vi.spyOn(medaskDoctorsApiClient.patients, 'list').mockResolvedValueOnce([patientFixture()])
    const store = useMedaskDoctorsPatientsStore()

    await store.loadPatients()
    expect(store.listState).toBe('loaded')
    expect(store.patientCount).toBe(1)

    list.mockRejectedValueOnce(new Error('network'))
    await store.loadPatients()
    expect(store.listState).toBe('failed')
  })

  it('tells a deleted patient (404) apart from a load that simply failed', async (): Promise<void> => {
    const get = vi
      .spyOn(medaskDoctorsApiClient.patients, 'get')
      .mockRejectedValueOnce(new MedaskDoctorsApiError({ message: 'Patient not found', status: 404, code: 'patient_not_found' }))
    const store = useMedaskDoctorsPatientsStore()

    await store.loadPatient({ patientId: 'gone' })
    expect(store.activePatientState).toBe('missing')
    expect(store.activePatient).toBeNull()

    get.mockRejectedValueOnce(new Error('network'))
    await store.loadPatient({ patientId: 'patient-1' })
    expect(store.activePatientState).toBe('failed')
  })

  it('keeps a patient’s chats out of the general history', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    vi.spyOn(medaskDoctorsApiClient.patients, 'createChat').mockResolvedValue({ conversation_id: 'chat-new' })
    const store = useMedaskDoctorsPatientsStore()

    expect(store.isPatientChat('chat-a')).toBe(false)
    await store.loadPatient({ patientId: 'patient-1' })
    expect(store.isPatientChat('chat-a')).toBe(true)

    expect(await store.createChat({ patientId: 'patient-1' })).toBe('chat-new')
    expect(store.isPatientChat('chat-new')).toBe(true)
    expect(store.isPatientChat('general-chat')).toBe(false)
  })

  it('shows a report at once as uploading, then as the server returns it', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    let finishUpload: (report: DoctorsPatientReport) => void = (): void => undefined
    vi.spyOn(medaskDoctorsApiClient.patients, 'uploadReport').mockImplementation(
      (params: { onProgress?: (percent: number) => void }): Promise<DoctorsPatientReport> => {
        params.onProgress?.(58)
        return new Promise<DoctorsPatientReport>((resolve): void => {
          finishUpload = resolve
        })
      },
    )
    const store = useMedaskDoctorsPatientsStore()
    await store.loadPatient({ patientId: 'patient-1' })

    const upload: Promise<void> = store.uploadReport({ patientId: 'patient-1', file: new File(['x'], 'Echo.pdf') })
    expect(store.activePatient?.reports[0]).toMatchObject({ title: 'Echo.pdf', status: 'uploading', progress: 58 })

    finishUpload(reportFixture())
    await upload
    expect(store.activePatient?.reports).toHaveLength(1)
    expect(store.activePatient?.reports[0]).toMatchObject({ id: 'report-server-1', status: 'ready' })
  })

  it('marks a failed upload, sends the same file again on Retry, and deletes a failed row without a server call', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    const upload = vi
      .spyOn(medaskDoctorsApiClient.patients, 'uploadReport')
      .mockRejectedValueOnce(new Error('Upload failed'))
      .mockRejectedValueOnce(new Error('Upload failed'))
    const removeReport = vi.spyOn(medaskDoctorsApiClient.patients, 'removeReport').mockResolvedValue(undefined)
    const store = useMedaskDoctorsPatientsStore()
    await store.loadPatient({ patientId: 'patient-1' })
    const file: File = new File(['x'], 'Echo.pdf')

    await store.uploadReport({ patientId: 'patient-1', file })
    const rowId: string = store.activePatient?.reports[0]?.id ?? ''
    expect(store.activePatient?.reports[0]?.status).toBe('failed')

    await store.retryReport({ patientId: 'patient-1', reportId: rowId })
    expect(upload).toHaveBeenCalledTimes(2)
    expect(upload.mock.calls[1]?.[0].file).toBe(file)
    expect(store.activePatient?.reports[0]?.status).toBe('failed')

    await store.removeReport({ patientId: 'patient-1', reportId: rowId })
    expect(removeReport).not.toHaveBeenCalled()
    expect(store.activePatient?.reports).toHaveLength(0)
  })

  it('follows a report that is still being read until the server has finished', async (): Promise<void> => {
    vi.useFakeTimers()
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    vi.spyOn(medaskDoctorsApiClient.patients, 'uploadReport').mockResolvedValue(reportFixture({ status: 'processing' }))
    const getReport = vi
      .spyOn(medaskDoctorsApiClient.patients, 'getReport')
      .mockResolvedValueOnce(reportFixture({ status: 'processing' }))
      .mockResolvedValueOnce(reportFixture({ status: 'unreadable' }))
    const store = useMedaskDoctorsPatientsStore()
    await store.loadPatient({ patientId: 'patient-1' })

    await store.uploadReport({ patientId: 'patient-1', file: new File(['x'], 'Echo.pdf') })
    expect(store.activePatient?.reports[0]?.status).toBe('processing')

    await vi.advanceTimersByTimeAsync(3000)
    expect(store.activePatient?.reports[0]?.status).toBe('processing')
    await vi.advanceTimersByTimeAsync(3000)
    expect(store.activePatient?.reports[0]?.status).toBe('unreadable')
    await vi.advanceTimersByTimeAsync(9000)
    expect(getReport).toHaveBeenCalledTimes(2)
  })

  it('adds a new visit note at the top and replaces an edited one in place', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(
      patientFixture({ visits: [visitFixture({ id: 'visit-old', notes: 'Old' })] }),
    )
    const saveVisit = vi
      .spyOn(medaskDoctorsApiClient.patients, 'saveVisit')
      .mockResolvedValueOnce(visitFixture({ id: 'visit-new', notes: 'New' }))
      .mockResolvedValueOnce(visitFixture({ id: 'visit-old', notes: 'Old, corrected' }))
    const store = useMedaskDoctorsPatientsStore()
    await store.loadPatient({ patientId: 'patient-1' })

    await store.saveVisit({ patientId: 'patient-1', form: { date: '2026-12-03', notes: 'New', plan: '' } })
    expect(store.activePatient?.visits.map((visit: DoctorsPatientVisit): string => visit.id)).toEqual(['visit-new', 'visit-old'])

    await store.saveVisit({ patientId: 'patient-1', visitId: 'visit-old', form: { date: '2026-12-01', notes: 'Old, corrected', plan: '' } })
    expect(saveVisit.mock.calls[1]?.[0].visitId).toBe('visit-old')
    expect(store.activePatient?.visits[1]?.notes).toBe('Old, corrected')
    expect(store.isSaving).toBe(false)
  })

  it('saves a note for another patient without touching the patient on screen', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    vi.spyOn(medaskDoctorsApiClient.patients, 'saveVisit').mockResolvedValue(visitFixture())
    const store = useMedaskDoctorsPatientsStore()
    await store.loadPatient({ patientId: 'patient-1' })

    await store.saveVisit({ patientId: 'patient-2', form: { date: '2026-12-03', notes: 'Other patient', plan: '' } })
    expect(store.activePatient?.visits).toHaveLength(0)
  })

  it('forgets everything on reset', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'list').mockResolvedValue([patientFixture()])
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    const store = useMedaskDoctorsPatientsStore()
    await store.loadPatients()
    await store.loadPatient({ patientId: 'patient-1' })

    store.reset()
    expect(store.patients).toEqual([])
    expect(store.activePatient).toBeNull()
    expect(store.listState).toBe('idle')
    expect(store.isPatientChat('chat-a')).toBe(false)
  })
})
