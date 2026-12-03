/** Shared checks for the sign-in and onboarding forms. */
export const DOCTORS_EMAIL_PATTERN: RegExp = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const DOCTORS_EMAIL_FORMAT_MESSAGE: string =
  'Enter a valid email address, like name@hospital.com.'

export const DOCTORS_PASSWORD_MIN_LENGTH: number = 8

export function isValidDoctorEmail(value: string): boolean {
  return DOCTORS_EMAIL_PATTERN.test(value.trim())
}

/** True when the browser reports no connection, or a request failed before reaching the server. */
export function isOfflineError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true
  }
  return error instanceof TypeError
}
