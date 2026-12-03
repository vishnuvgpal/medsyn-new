// Patient layer. A patient record belongs to one doctor and holds that
// patient's reports, visit notes and chats.

export type DoctorsPatientAvatarTone = 'navy' | 'teal' | 'warm'

export type DoctorsPatientReportKind = 'pdf' | 'doc' | 'image'

/** M male, F female, O other. */
export type DoctorsPatientSex = 'M' | 'F' | 'O'

export const DOCTORS_PATIENT_SEX_LABELS: Readonly<Record<DoctorsPatientSex, string>> = {
  M: 'Male',
  F: 'Female',
  O: 'Other',
}

/**
 * Where a report is in its life:
 * - uploading: the file is on its way to the server
 * - processing: uploaded, and being read so answers can use it
 * - ready: read and available to answers
 * - failed: the upload did not finish
 * - unreadable: uploaded, but the text could not be read from it
 */
export type DoctorsPatientReportStatus = 'uploading' | 'processing' | 'ready' | 'failed' | 'unreadable'

export interface DoctorsPatientReport {
  id: string
  title: string
  kind: DoctorsPatientReportKind
  sizeLabel: string
  uploadedLabel: string
  status: DoctorsPatientReportStatus
  /** 0 to 100 while uploading. */
  progress: number
}

export interface DoctorsPatientVisit {
  id: string
  /** Day of the visit, as YYYY-MM-DD. */
  date: string
  dateLabel: string
  relativeLabel: string
  notes: string
  plan: string | null
  attachments: string[]
}

export interface DoctorsPatientChat {
  id: string
  title: string
  preview: string
  timeLabel: string
}

export interface DoctorsPatient {
  id: string
  initials: string
  avatarTone: DoctorsPatientAvatarTone
  name: string
  age: number
  sex: DoctorsPatientSex
  mrn: string
  addedLabel: string
  primaryConditions: string[]
  secondaryConditions: string[]
  importantNotes: string
  reports: DoctorsPatientReport[]
  visits: DoctorsPatientVisit[]
  chats: DoctorsPatientChat[]
  lastSeenLabel: string
  /** One line for the context strip and search, for example "58M · T2DM, HTN". */
  oneLineSummary: string
}

/** What the doctor types when adding or editing a patient. */
export interface DoctorsPatientForm {
  name: string
  age: number
  sex: DoctorsPatientSex
  mrn: string
  /** One list. The record shows the first few as the patient's main conditions. */
  conditions: string[]
  importantNotes: string
}

export interface DoctorsPatientVisitForm {
  /** Day of the visit, as YYYY-MM-DD. */
  date: string
  notes: string
  plan: string
}

/** Where a consultation recording was started from. Both end as a visit note. */
export type DoctorsTranscribeSource = 'patient' | 'visit-note'

/**
 * Where a consultation recording is in its life:
 * - idle: nothing is being recorded
 * - permission: explaining why the microphone is needed, before the browser asks
 * - denied: the browser refused the microphone
 * - recording / paused: audio is being captured
 * - processing: the recording is being turned into text
 * - failed: the text could not be made; the audio is still held
 * - review: the doctor checks the text before saving it
 */
export type DoctorsTranscribePhase =
  | 'idle'
  | 'permission'
  | 'denied'
  | 'recording'
  | 'paused'
  | 'processing'
  | 'failed'
  | 'review'

export const DOCTORS_PATIENT_REPORT_EXTENSIONS: readonly string[] = ['pdf', 'docx', 'jpg', 'jpeg', 'png', 'webp']
export const DOCTORS_PATIENT_REPORT_MAX_SIZE_MB: number = 50
/** One consultation recording runs for at most this long. */
export const DOCTORS_TRANSCRIBE_MAX_MINUTES: number = 30
