import type { MedaskDoctorsFlags } from '@/types/medaskDoctors'

function parseBooleanFlag(
  value: string | undefined,
  fallback: boolean,
): boolean {
  if (value === undefined) {
    return fallback
  }

  const normalized: string = value.trim().toLowerCase()
  if (normalized === 'true') {
    return true
  }

  if (normalized === 'false') {
    return false
  }

  return false
}

export const MEDASK_DOCTORS_ENABLED: boolean = parseBooleanFlag(
  import.meta.env.VITE_MEDASK_DOCTORS_ENABLED,
  true,
)

export const MEDASK_API_BASE_URL: string = import.meta.env.VITE_MEDASK_API_BASE_URL ?? '/md'

/** Google OAuth Web client ID. Empty hides the Google sign-in button. */
export const MEDASK_GOOGLE_CLIENT_ID: string = (import.meta.env.VITE_MEDASK_GOOGLE_CLIENT_ID ?? '').trim()

export const MEDASK_DOCTORS_FLAGS: Readonly<MedaskDoctorsFlags> = {
  emailPasswordAuth: true,
  googleSignOn: MEDASK_GOOGLE_CLIENT_ID !== '',
  partnerCodeAccess: true,
  chatPersistedHistory: true,
  chatCitations: true,
  chatSearch: true,
  chatFeedback: true,
  directSubscription: parseBooleanFlag(
    import.meta.env.VITE_MEDASK_DOCTORS_ENABLE_DIRECT_SUBSCRIPTION,
    false,
  ),
  takeawayPanel: parseBooleanFlag(
    import.meta.env.VITE_MEDASK_DOCTORS_ENABLE_TAKEAWAY,
    false,
  ),
  summarise: parseBooleanFlag(
    import.meta.env.VITE_MEDASK_DOCTORS_ENABLE_SUMMARISE,
    false,
  ),
  patientManagement: parseBooleanFlag(
    import.meta.env.VITE_MEDASK_DOCTORS_ENABLE_PATIENTS,
    false,
  ),
  // FR-19 enabled 2026-09-18: profile editing and FR-20 access details are ready.
  settings: parseBooleanFlag(
    import.meta.env.VITE_MEDASK_DOCTORS_ENABLE_SETTINGS,
    true,
  ),
  voiceInput: parseBooleanFlag(
    import.meta.env.VITE_MEDASK_DOCTORS_ENABLE_VOICE_INPUT,
    false,
  ),
  composerAttachments: parseBooleanFlag(
    import.meta.env.VITE_MEDASK_DOCTORS_ENABLE_ATTACHMENTS,
    false,
  ),
  phoneOtpAuth: false,
}
