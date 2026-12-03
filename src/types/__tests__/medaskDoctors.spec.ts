import { describe, expect, it } from 'vitest'

import {
  MEDASK_DOCTORS_AGENT_SPEED_MODES,
  MEDASK_DOCTORS_DEFAULT_AGENT_SPEED_MODE,
  isMedaskDoctorsAgentSpeedMode,
  MEDASK_DOCTORS_UNKNOWN_ERROR_CODE,
  MEDASK_DOCTORS_UNKNOWN_ERROR_MESSAGE,
  formatDocumentSize,
  isMedaskDoctorsSseStatusPayload,
  readMedaskDoctorsSseDeltaText,
  toMedaskDoctorsSseControlPayload,
} from '@/types/medaskDoctors'
import type { MedaskDoctorsSseControlPayload } from '@/types/medaskDoctors'

describe('formatDocumentSize', () => {
  it('returns an em dash when documentSizeInBytes is null', () => {
    expect(formatDocumentSize({ documentSizeInBytes: null })).toBe('—')
  })

  it('formats bytes as megabytes to one decimal place', () => {
    expect(formatDocumentSize({ documentSizeInBytes: 2_097_152 })).toBe('2.0 MB')
    expect(formatDocumentSize({ documentSizeInBytes: 1_572_864 })).toBe('1.5 MB')
  })
})

describe('isMedaskDoctorsSseStatusPayload', (): void => {
  it('accepts a lattice status payload that declares type status', (): void => {
    expect(isMedaskDoctorsSseStatusPayload({ type: 'status', message: 'Searching' })).toBe(true)
  })

  it('accepts the attachment status payload that declares no type at all', (): void => {
    expect(
      isMedaskDoctorsSseStatusPayload({
        status: 'reading_attached_documents',
        conversation_document_count: 2,
      }),
    ).toBe(true)
  })

  it('rejects a payload whose declared type belongs to another event', (): void => {
    expect(isMedaskDoctorsSseStatusPayload({ type: 'completed', data: { response: 'x' } })).toBe(false)
  })

  it('rejects a non-object payload', (): void => {
    expect(isMedaskDoctorsSseStatusPayload('status')).toBe(false)
    expect(isMedaskDoctorsSseStatusPayload(null)).toBe(false)
  })
})

describe('readMedaskDoctorsSseDeltaText', (): void => {
  it('returns the text of a well-formed delta payload', (): void => {
    expect(readMedaskDoctorsSseDeltaText({ type: 'delta', text: 'Hello ' })).toBe('Hello ')
  })

  it('returns an empty string when the payload declares another type', (): void => {
    expect(readMedaskDoctorsSseDeltaText({ type: 'completed', text: 'Hello ' })).toBe('')
  })

  it('returns an empty string when text is missing or not a string', (): void => {
    expect(readMedaskDoctorsSseDeltaText({ type: 'delta' })).toBe('')
    expect(readMedaskDoctorsSseDeltaText({ type: 'delta', text: 7 })).toBe('')
  })

  it('returns an empty string for a non-object payload', (): void => {
    expect(readMedaskDoctorsSseDeltaText(null)).toBe('')
  })
})

describe('toMedaskDoctorsSseControlPayload', (): void => {
  it('narrows a completed payload that carries a non-blank string response', (): void => {
    const control: MedaskDoctorsSseControlPayload | null = toMedaskDoctorsSseControlPayload({
      type: 'completed',
      data: { response: 'A low-FODMAP diet may help.' },
    })

    expect(control?.type).toBe('completed')
    expect(control?.type === 'completed' && control.data.response).toBe('A low-FODMAP diet may help.')
  })

  it('rejects a completed payload whose response is blank', (): void => {
    expect(toMedaskDoctorsSseControlPayload({ type: 'completed', data: { response: '   ' } })).toBeNull()
  })

  it('rejects a completed payload whose response is not a string', (): void => {
    expect(
      toMedaskDoctorsSseControlPayload({ type: 'completed', data: { response: ['a', 'b'] } }),
    ).toBeNull()
    expect(toMedaskDoctorsSseControlPayload({ type: 'completed', data: {} })).toBeNull()
  })

  it('narrows an error payload and keeps its upstream code and safe message', (): void => {
    const control: MedaskDoctorsSseControlPayload | null = toMedaskDoctorsSseControlPayload({
      type: 'error',
      request_id: 'r1',
      code: 'empty_model_response',
      message: 'The research service finished without a visible answer.',
    })

    expect(control).toEqual({
      type: 'error',
      request_id: 'r1',
      code: 'empty_model_response',
      message: 'The research service finished without a visible answer.',
    })
  })

  it('substitutes safe fallbacks when an error payload omits code or message', (): void => {
    const control: MedaskDoctorsSseControlPayload | null = toMedaskDoctorsSseControlPayload({
      type: 'error',
      request_id: 'r1',
    })

    expect(control).toEqual({
      type: 'error',
      request_id: 'r1',
      code: MEDASK_DOCTORS_UNKNOWN_ERROR_CODE,
      message: MEDASK_DOCTORS_UNKNOWN_ERROR_MESSAGE,
    })
  })

  it('substitutes safe fallbacks when an error payload has non-string code or message', (): void => {
    const control: MedaskDoctorsSseControlPayload | null = toMedaskDoctorsSseControlPayload({
      type: 'error',
      code: 7,
      message: { detail: 'boom' },
    })

    expect(control).toEqual({
      type: 'error',
      request_id: '',
      code: MEDASK_DOCTORS_UNKNOWN_ERROR_CODE,
      message: MEDASK_DOCTORS_UNKNOWN_ERROR_MESSAGE,
    })
  })

  it('narrows a done payload', (): void => {
    expect(toMedaskDoctorsSseControlPayload({ type: 'done', request_id: 'r1' })).toEqual({
      type: 'done',
      request_id: 'r1',
    })
  })

  it('returns null for an unknown control type', (): void => {
    expect(toMedaskDoctorsSseControlPayload({ type: 'reasoning', text: 'private' })).toBeNull()
  })

  it('returns null for a payload with no type and for a non-object payload', (): void => {
    expect(toMedaskDoctorsSseControlPayload({ request_id: 'r1' })).toBeNull()
    expect(toMedaskDoctorsSseControlPayload('done')).toBeNull()
  })
})

describe('MEDASK_DOCTORS_AGENT_SPEED_MODES', (): void => {
  it('lists every mode, shallowest to deepest', (): void => {
    expect(MEDASK_DOCTORS_AGENT_SPEED_MODES).toEqual([
      'fast',
      'instant',
      'thinking',
      'professional',
      'researcher',
    ])
  })

  it('keeps instant as the default', (): void => {
    expect(MEDASK_DOCTORS_DEFAULT_AGENT_SPEED_MODE).toBe('instant')
  })

  it('accepts the two new modes', (): void => {
    expect(isMedaskDoctorsAgentSpeedMode('fast')).toBe(true)
    expect(isMedaskDoctorsAgentSpeedMode('researcher')).toBe(true)
  })

  it('rejects the names we deliberately did not use', (): void => {
    expect(isMedaskDoctorsAgentSpeedMode('flash')).toBe(false)
    expect(isMedaskDoctorsAgentSpeedMode('research')).toBe(false)
  })
})
