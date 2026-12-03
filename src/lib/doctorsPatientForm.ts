// Checks and small helpers shared by the patient forms (new patient, edit patient, visit note).
import type { DoctorsPatient, DoctorsPatientForm } from '@/types/medaskDoctorsPatients'

export const DOCTORS_PATIENT_NAME_MESSAGE: string = "Enter the patient's name or an identifier."
export const DOCTORS_PATIENT_AGE_MESSAGE: string = 'Enter an age between 0 and 120.'
export const DOCTORS_PATIENT_AGE_MAX: number = 120

/** True for a whole or decimal number from 0 to 120. An empty box is not valid. */
export function isValidPatientAge(value: string | number): boolean {
  const text: string = String(value).trim()
  if (text === '') {
    return false
  }
  const age: number = Number(text)
  return !Number.isNaN(age) && age >= 0 && age <= DOCTORS_PATIENT_AGE_MAX
}

/** The edit form for a patient already on record. */
export function patientToForm(patient: DoctorsPatient): DoctorsPatientForm {
  return {
    name: patient.name,
    age: patient.age,
    sex: patient.sex,
    mrn: patient.mrn,
    conditions: [...patient.primaryConditions, ...patient.secondaryConditions],
    importantNotes: patient.importantNotes,
  }
}

/** Split what the doctor typed in a comma-separated box into a clean list. */
export function splitConditions(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((item: string): string => item.trim())
    .filter((item: string): boolean => item !== '')
}

/** Today as YYYY-MM-DD in the doctor's own time zone, for a date box. */
export function todayForDateInput(now: Date = new Date()): string {
  const month: string = String(now.getMonth() + 1).padStart(2, '0')
  const day: string = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** A recording length as MM:SS. */
export function formatRecordingTime(seconds: number): string {
  const minutes: string = Math.floor(seconds / 60).toString().padStart(2, '0')
  const rest: string = (seconds % 60).toString().padStart(2, '0')
  return `${minutes}:${rest}`
}
