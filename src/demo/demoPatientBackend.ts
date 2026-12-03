// Sample answers for the patient layer: the list, one patient, reports,
// visit notes, patient chats and transcription.
import { PATIENTS } from '@/demo/demoPatients'
import type { Patient, PatientReport, PatientVisit } from '@/demo/demoPatients'
import { activeScenario } from '@/demo/demoState'
import type {
  DoctorsPatient,
  DoctorsPatientReport,
  DoctorsPatientVisit,
} from '@/types/medaskDoctorsPatients'

function toReport(report: PatientReport): DoctorsPatientReport {
  return {
    id: report.id,
    title: report.title,
    kind: report.kind,
    sizeLabel: report.sizeLabel,
    uploadedLabel: `Uploaded ${report.uploaded}`,
    status: 'ready',
    progress: 100,
  }
}

function dateInputValue(label: string): string {
  const parsed: Date = new Date(label)
  if (Number.isNaN(parsed.getTime())) return ''
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
}

function dateLabel(value: unknown): string {
  const parsed: Date = new Date(`${String(value)}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return 'Today'
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function toVisit(visit: PatientVisit): DoctorsPatientVisit {
  return {
    id: visit.id,
    date: dateInputValue(visit.date),
    dateLabel: visit.date,
    relativeLabel: visit.relative,
    notes: visit.notes,
    plan: visit.plan ?? null,
    attachments: visit.attachments ?? [],
  }
}

function toPatient(patient: Patient): DoctorsPatient {
  return {
    id: patient.id,
    initials: patient.initials,
    avatarTone: patient.avatarTone,
    name: patient.name,
    age: patient.age,
    sex: patient.sex,
    mrn: patient.mrn,
    addedLabel: patient.addedLabel,
    primaryConditions: patient.primaryConditions,
    secondaryConditions: patient.secondaryConditions,
    importantNotes: patient.importantNotes,
    reports: patient.reports.map(toReport),
    visits: patient.visits.map(toVisit),
    chats: patient.chats.map((chat) => ({ id: `pchat-${patient.id}-${chat.id}`, title: chat.title, preview: chat.preview, timeLabel: chat.time })),
    lastSeenLabel: patient.lastSeenLabel,
    oneLineSummary: patient.oneLineSummary,
  }
}

/** The sample records, kept for this visit so adds, edits and deletes show up. */
let records: DoctorsPatient[] | null = null

function all(): DoctorsPatient[] {
  if (records === null) {
    records = PATIENTS.map(toPatient)
  }
  return records
}

// A doctor with a long list, to show that the menu's Recent never grows past five.
const EXTRA_NAMES: readonly [string, number, 'M' | 'F', string][] = [
  ['Meera Pillai', 46, 'F', 'Hypothyroidism'],
  ['Arjun Rao', 63, 'M', 'COPD'],
  ['Fatima Sheikh', 29, 'F', 'PCOS'],
  ['Suresh Iyer', 74, 'M', 'Heart failure'],
  ['Kavya Reddy', 38, 'F', 'Migraine'],
  ['Thomas George', 55, 'M', 'Gout'],
  ['Lakshmi Menon', 67, 'F', 'Osteoporosis'],
  ['Rahul Desai', 41, 'M', 'Asthma'],
  ['Neha Joshi', 33, 'F', 'Iron deficiency anaemia'],
]

function manyPatients(): DoctorsPatient[] {
  const base: DoctorsPatient[] = all()
  const template: DoctorsPatient | undefined = base[0]
  if (!template) return base
  const extra: DoctorsPatient[] = EXTRA_NAMES.map(([name, age, sex, condition], index: number): DoctorsPatient => ({
    ...template,
    id: `extra-${index + 1}`,
    name,
    initials: name.split(' ').map((part: string): string => part[0] ?? '').join(''),
    age,
    sex,
    primaryConditions: [condition],
    secondaryConditions: [],
    oneLineSummary: `${age}${sex} · ${condition}`,
    chats: [],
  }))
  return [...base, ...extra]
}

class PatientMissing extends Error {}

function find(id: string): DoctorsPatient {
  const patient: DoctorsPatient | undefined = all().find((item: DoctorsPatient): boolean => item.id === id)
  if (!patient) throw new PatientMissing(id)
  return patient
}

function withScenario(patient: DoctorsPatient): DoctorsPatient {
  const flags: string[] = activeScenario()?.flags ?? []
  // A patient with nothing recorded yet, for the empty "Patient context" panel.
  if (flags.includes('patient-bare')) {
    return {
      ...patient,
      primaryConditions: [],
      secondaryConditions: [],
      importantNotes: '',
      reports: [],
      visits: [],
      oneLineSummary: `${patient.age}${patient.sex}`,
    }
  }
  const unreadable: DoctorsPatientReport = {
    id: 'r-unreadable',
    title: 'Scan_0412.jpg',
    kind: 'image',
    sizeLabel: 'Image · 3.2 MB',
    uploadedLabel: 'Uploaded today',
    status: 'unreadable',
    progress: 100,
  }
  return {
    ...patient,
    reports: flags.includes('reports-empty')
      ? []
      : flags.includes('report-unreadable')
        ? [unreadable, ...patient.reports]
        : patient.reports,
    visits: flags.includes('visits-empty') ? [] : patient.visits,
    chats: flags.includes('chats-empty') ? [] : patient.chats,
  }
}

/**
 * Called by the sample upload when a report file arrives. The report is kept
 * with the patient, and is "being read" until the next time the app asks.
 */
export function receiveDemoReport(params: { patientId: string; fileName: string; fileSize: number }): DoctorsPatientReport {
  const extension: string = params.fileName.split('.').pop()?.toLowerCase() ?? ''
  const kind: DoctorsPatientReport['kind'] = extension === 'pdf' ? 'pdf' : extension === 'docx' ? 'doc' : 'image'
  const kindLabel: string = kind === 'pdf' ? 'PDF' : kind === 'doc' ? 'DOCX' : 'Image'
  const sizeLabel: string =
    params.fileSize < 1024 * 1024
      ? `${Math.max(1, Math.round(params.fileSize / 1024))} KB`
      : `${(params.fileSize / (1024 * 1024)).toFixed(1)} MB`
  const report: DoctorsPatientReport = {
    id: `r-upload-${Date.now()}`,
    title: params.fileName,
    kind,
    sizeLabel: `${kindLabel} · ${sizeLabel}`,
    uploadedLabel: 'Uploaded today',
    status: 'processing',
    progress: 100,
  }
  const patient: DoctorsPatient | undefined = all().find((item: DoctorsPatient): boolean => item.id === params.patientId)
  if (patient) patient.reports = [report, ...patient.reports]
  return report
}

/** What kind of file a stored report is, for the sample report viewer. */
export function demoReportKind(params: { patientId: string; reportId: string }): DoctorsPatientReport | undefined {
  return all()
    .find((item: DoctorsPatient): boolean => item.id === params.patientId)
    ?.reports.find((report: DoctorsPatientReport): boolean => report.id === params.reportId)
}

function idFrom(url: URL, position: number): string {
  return url.pathname.split('/')[position] ?? ''
}

function fromForm(body: Record<string, unknown>, base?: DoctorsPatient): DoctorsPatient {
  const name: string = String(body.name ?? base?.name ?? '').trim()
  const conditions: string[] = Array.isArray(body.conditions)
    ? (body.conditions as unknown[]).map((item: unknown): string => String(item).trim()).filter((item: string): boolean => item !== '')
    : []
  const age: number = Number(body.age ?? base?.age ?? 0)
  const sex: 'M' | 'F' | 'O' = body.sex === 'F' ? 'F' : body.sex === 'O' ? 'O' : 'M'
  return {
    id: base?.id ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    initials: name.split(/\s+/).map((part: string): string => part[0] ?? '').join('').slice(0, 2).toUpperCase(),
    avatarTone: base?.avatarTone ?? 'navy',
    name,
    age,
    sex,
    mrn: String(body.mrn ?? base?.mrn ?? ''),
    addedLabel: base?.addedLabel ?? 'Added today',
    primaryConditions: conditions.slice(0, 3),
    secondaryConditions: conditions.slice(3),
    importantNotes: String(body.importantNotes ?? ''),
    reports: base?.reports ?? [],
    visits: base?.visits ?? [],
    chats: base?.chats ?? [],
    lastSeenLabel: base?.lastSeenLabel ?? 'Not seen yet',
    oneLineSummary: `${age}${sex} · ${conditions.slice(0, 3).join(', ')}`,
  }
}

export const DEMO_PATIENT_MISSING: typeof PatientMissing = PatientMissing

export const DEMO_PATIENT_HANDLERS: Record<string, (request: { body: Record<string, unknown>; url: URL }) => unknown> = {
  'GET /patients': (): unknown => {
    const flags: string[] = activeScenario()?.flags ?? []
    if (flags.includes('patients-empty')) return []
    return flags.includes('patients-many') ? manyPatients() : all()
  },
  'POST /patients': ({ body }): unknown => {
    const created: DoctorsPatient = fromForm(body)
    records = [created, ...all()]
    return created
  },
  'GET /patients/:id': ({ url }): unknown => withScenario(find(idFrom(url, 5))),
  'PUT /patients/:id': ({ url, body }): unknown => {
    const updated: DoctorsPatient = fromForm(body, find(idFrom(url, 5)))
    records = all().map((item: DoctorsPatient): DoctorsPatient => (item.id === updated.id ? updated : item))
    return updated
  },
  'DELETE /patients/:id': ({ url }): unknown => {
    records = all().filter((item: DoctorsPatient): boolean => item.id !== idFrom(url, 5))
    return {}
  },
  // The app asks this while a report is being read. The sample server finishes
  // reading on the first ask, unless the scenario holds it ('report-reading').
  'GET /patients/:id/reports/:report_id': ({ url }): unknown => {
    const patient: DoctorsPatient = find(idFrom(url, 5))
    const report: DoctorsPatientReport | undefined = patient.reports.find(
      (item: DoctorsPatientReport): boolean => item.id === idFrom(url, 7),
    )
    if (!report) throw new PatientMissing(idFrom(url, 7))
    if (report.status === 'processing' && !activeScenario()?.flags?.includes('report-reading')) {
      report.status = 'ready'
    }
    return report
  },
  'DELETE /patients/:id/reports/:report_id': ({ url }): unknown => {
    const patient: DoctorsPatient = find(idFrom(url, 5))
    patient.reports = patient.reports.filter((report: DoctorsPatientReport): boolean => report.id !== idFrom(url, 7))
    return {}
  },
  'POST /patients/:id/visits': ({ url, body }): unknown => {
    const visit: DoctorsPatientVisit = {
      id: `v-${Date.now()}`,
      date: String(body.date ?? ''),
      dateLabel: dateLabel(body.date),
      relativeLabel: 'Just now',
      notes: String(body.notes ?? ''),
      plan: body.plan ? String(body.plan) : null,
      attachments: [],
    }
    find(idFrom(url, 5)).visits.unshift(visit)
    return visit
  },
  'PUT /patients/:id/visits/:visit_id': ({ url, body }): unknown => {
    const patient: DoctorsPatient = find(idFrom(url, 5))
    const existing: DoctorsPatientVisit | undefined = patient.visits.find(
      (visit: DoctorsPatientVisit): boolean => visit.id === idFrom(url, 7),
    )
    const saved: DoctorsPatientVisit = {
      id: idFrom(url, 7),
      date: String(body.date ?? existing?.date ?? ''),
      dateLabel: body.date ? dateLabel(body.date) : (existing?.dateLabel ?? 'Today'),
      relativeLabel: existing?.relativeLabel ?? 'Just now',
      notes: String(body.notes ?? ''),
      plan: body.plan ? String(body.plan) : null,
      attachments: existing?.attachments ?? [],
    }
    patient.visits = patient.visits.map((visit: DoctorsPatientVisit): DoctorsPatientVisit => (visit.id === saved.id ? saved : visit))
    return saved
  },
  'DELETE /patients/:id/visits/:visit_id': ({ url }): unknown => {
    const patient: DoctorsPatient = find(idFrom(url, 5))
    patient.visits = patient.visits.filter((visit: DoctorsPatientVisit): boolean => visit.id !== idFrom(url, 7))
    return {}
  },
  'POST /patients/:id/chats': ({ url }): unknown => ({ conversation_id: `pchat-${idFrom(url, 5)}-new` }),
  // Plain text, as one block. The sample does not label who is speaking.
  'POST /patients/:id/transcriptions': (): unknown => ({
    text:
      'Patient reports breathlessness on climbing two flights, worse over the last three weeks. ' +
      'No orthopnoea. Ankle swelling in the evenings. Blood pressure today one forty eight over ninety two. ' +
      'Home readings averaging one forty four over eighty eight. Currently on telmisartan forty, metformin one gram twice daily. ' +
      'Plan: add empagliflozin ten milligrams once daily, recheck renal panel in two weeks.',
  }),
}
