import { describe, expect, it } from 'vitest'

import {
  formatRecordingTime,
  isValidPatientAge,
  patientToForm,
  splitConditions,
  todayForDateInput,
} from '@/lib/doctorsPatientForm'
import type { DoctorsPatient } from '@/types/medaskDoctorsPatients'

describe('doctorsPatientForm', (): void => {
  it('accepts ages from 0 to 120 and refuses an empty box, text and anything outside', (): void => {
    expect(isValidPatientAge('0')).toBe(true)
    expect(isValidPatientAge('58')).toBe(true)
    expect(isValidPatientAge(120)).toBe(true)
    expect(isValidPatientAge('')).toBe(false)
    expect(isValidPatientAge('  ')).toBe(false)
    expect(isValidPatientAge('abc')).toBe(false)
    expect(isValidPatientAge('-1')).toBe(false)
    expect(isValidPatientAge('121')).toBe(false)
  })

  it('splits a comma-separated line into a clean list', (): void => {
    expect(splitConditions(' Type 2 Diabetes, Hypertension ,, CKD Stage 3 ')).toEqual([
      'Type 2 Diabetes',
      'Hypertension',
      'CKD Stage 3',
    ])
    expect(splitConditions('')).toEqual([])
  })

  it('fills the edit form from a patient, with main and other conditions as one list', (): void => {
    const patient: DoctorsPatient = {
      id: 'p1',
      initials: 'RK',
      avatarTone: 'navy',
      name: 'Ravi Kumar',
      age: 58,
      sex: 'M',
      mrn: '10442',
      addedLabel: 'Added Feb 2026',
      primaryConditions: ['Type 2 Diabetes'],
      secondaryConditions: ['Hyperlipidaemia'],
      importantNotes: 'Metformin intolerance',
      reports: [],
      visits: [],
      chats: [],
      lastSeenLabel: 'Seen 2 days ago',
      oneLineSummary: '58M · T2DM',
    }
    expect(patientToForm(patient)).toEqual({
      name: 'Ravi Kumar',
      age: 58,
      sex: 'M',
      mrn: '10442',
      conditions: ['Type 2 Diabetes', 'Hyperlipidaemia'],
      importantNotes: 'Metformin intolerance',
    })
  })

  it('formats today for a date box in local time', (): void => {
    expect(todayForDateInput(new Date(2026, 11, 3, 23, 30))).toBe('2026-12-03')
    expect(todayForDateInput(new Date(2026, 0, 9, 0, 5))).toBe('2026-01-09')
  })

  it('formats a recording length as minutes and seconds', (): void => {
    expect(formatRecordingTime(0)).toBe('00:00')
    expect(formatRecordingTime(47)).toBe('00:47')
    expect(formatRecordingTime(194)).toBe('03:14')
  })
})
