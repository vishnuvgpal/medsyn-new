import { MEDASK_API_BASE_URL, MEDASK_DOCTORS_ENABLED } from '@/lib/medaskDoctorsFlags'
import {
  MEDASK_DOCTORS_SEED_CONVERSATIONS,
  MEDASK_DOCTORS_SEED_PATIENT_RESULTS,
  MEDASK_DOCTORS_STARTER_PROMPTS,
  buildConversationSummaries,
} from '@/lib/medaskDoctorsReferenceData'
import type {
  DoctorAccessGrant,
  DoctorAuthResponse,
  DoctorBootstrapResponse,
  DoctorIdentity,
  DoctorProfileForm,
  DoctorSession,
  DoctorSidebarSummary,
  DoctorsConversationDetail,
  DoctorsConversationSummary,
  DoctorsSearchResult,
  DoctorsStarterPrompt,
  DoctorsUsageSnapshot,
} from '@/types/medaskDoctors'

const STORAGE_KEYS = {
  doctor: 'medask_doctors_app_doctor',
  session: 'medask_doctors_app_session',
  accessGrant: 'medask_doctors_app_access_grant',
  conversations: 'medask_doctors_app_conversations',
  passwordResetEmail: 'medask_doctors_app_password_reset_email',
} as const

function assertFeatureEnabled(): void {
  if (!MEDASK_DOCTORS_ENABLED) {
    throw new Error('MedAsk doctors feature is disabled.')
  }
}

function readStorage<T>(key: string): T | null {
  try {
    const raw: string | null = localStorage.getItem(key)
    if (!raw) {
      return null
    }

    return JSON.parse(raw) as T
  } catch (error: unknown) {
    console.warn('Failed to parse MedAsk doctors storage.', error)
    return null
  }
}

function writeStorage<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value))
}

function createId(prefix: string): string {
  const randomPart: string = Math.random().toString(36).slice(2, 10)
  return `${prefix}-${randomPart}`
}

function displayNameFromEmail(email: string): string {
  const localPart: string = email.split('@')[0] ?? 'doctor'
  const words: string[] = localPart.split(/[._-]+/).filter(Boolean)
  if (words.length === 0) {
    return 'Dr. Sharma'
  }

  const formattedWords: string[] = words.map((word: string): string => {
    return `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`
  })
  return `Dr. ${formattedWords.join(' ')}`
}

function defaultDoctor(email: string): DoctorIdentity {
  const fullName: string = displayNameFromEmail(email)
  const firstName: string = fullName.replace(/^Dr\.\s*/, '').split(' ')[0] ?? 'Doctor'
  return {
    id: createId('doctor'),
    email,
    full_name: fullName,
    first_name: firstName,
    country_code: 'IN',
    primary_specialty_code: '',
    phone_number: '',
    years_in_practice_bucket: '2-5',
    practice_setting: '',
    medical_registration_number: null,
    profile_completed: false,
    access_granted: false,
  }
}

function defaultSession(): DoctorSession {
  return {
    id: createId('session'),
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  }
}

function defaultUsage(): DoctorsUsageSnapshot {
  return {
    used_percentage: 12,
    resets_at_label: 'Resets at 12:00 AM',
  }
}

function buildSidebarSummary(doctor: DoctorIdentity): DoctorSidebarSummary {
  const initials: string =
    doctor.full_name
      .replace(/^Dr\.\s*/, '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((value: string): string => value.slice(0, 1).toUpperCase())
      .join('') || 'DS'

  const locationLabel: string = doctor.country_code === 'IN' ? 'Mumbai' : doctor.country_code
  const specialtyLabel: string = doctor.primary_specialty_code || 'Cardiology'

  return {
    doctor_name: doctor.full_name || 'Dr. Priya Sharma',
    specialty_label: specialtyLabel,
    location_label: locationLabel,
    initials,
  }
}

function buildNextRoute(doctor: DoctorIdentity): string {
  if (!doctor.profile_completed) {
    return '/profile'
  }

  if (!doctor.access_granted) {
    return '/coupon'
  }

  return '/welcome'
}

function readDoctor(): DoctorIdentity | null {
  return readStorage<DoctorIdentity>(STORAGE_KEYS.doctor)
}

function readSession(): DoctorSession | null {
  return readStorage<DoctorSession>(STORAGE_KEYS.session)
}

function readAccessGrant(): DoctorAccessGrant | null {
  return readStorage<DoctorAccessGrant>(STORAGE_KEYS.accessGrant)
}

function seededConversations(): DoctorsConversationDetail[] {
  return MEDASK_DOCTORS_SEED_CONVERSATIONS.map(
    (conversation: DoctorsConversationDetail): DoctorsConversationDetail => ({
      ...conversation,
      citations: conversation.citations.map((citation) => ({ ...citation })),
    }),
  )
}

function readConversations(): DoctorsConversationDetail[] {
  const stored: DoctorsConversationDetail[] | null = readStorage<DoctorsConversationDetail[]>(
    STORAGE_KEYS.conversations,
  )
  if (stored && stored.length > 0) {
    return stored
  }

  const seeded: DoctorsConversationDetail[] = seededConversations()
  writeStorage(STORAGE_KEYS.conversations, seeded)
  return seeded
}

function writeConversations(conversations: DoctorsConversationDetail[]): void {
  writeStorage(STORAGE_KEYS.conversations, conversations)
}

function trimAndNormalizeAccessCode(accessCode: string): string {
  return accessCode.replace(/[-\s]+/g, '').toUpperCase()
}

function buildAccessGrant(): DoctorAccessGrant {
  return {
    id: createId('grant'),
    grant_type: 'sponsored',
    sponsor_name: 'Sun Pharma',
    status: 'active',
    valid_until: '2026-11-06',
  }
}

function buildConversationFromPrompt(prompt: DoctorsStarterPrompt): DoctorsConversationDetail {
  const now: string = new Date().toISOString()
  return {
    id: createId('conv'),
    title: prompt.title,
    question: prompt.prompt,
    answer_text:
      'This onboarding-and-shell slice ships the doctor-facing shell with seeded MedAsk content. Live streaming and persisted turn-by-turn runtime land in the next implementation slice.',
    answer_html: `<p>This onboarding-and-shell slice ships the doctor-facing shell with seeded MedAsk content. <strong>Live streaming and persisted turn-by-turn runtime</strong> land in the next implementation slice.</p>`,
    takeaway: 'Doctor-facing shell delivered. Live MedAsk runtime arrives next.',
    citations: [],
    usage_percentage: 32,
    last_message_preview: 'Doctor-facing shell delivered. Live MedAsk runtime arrives next.',
    createdAt: now,
    updated_at: now,
    is_patient_scoped: false,
    patient_id: null,
    starter_prompt_id: prompt.id,
    has_summarise: false,
  }
}

function buildConversationFromQuestion(question: string): DoctorsConversationDetail {
  const now: string = new Date().toISOString()
  const title: string = question.length > 56 ? `${question.slice(0, 56).trim()}…` : question
  return {
    id: createId('conv'),
    title,
    question,
    answer_text:
      'Thanks — this doctor shell is wired and ready. The MedAsk streaming runtime and citations hydration are implemented in the next feature slice.',
    answer_html: `<p>Thanks — this doctor shell is wired and ready. The <strong>MedAsk streaming runtime</strong> and citations hydration are implemented in the next feature slice.</p>`,
    takeaway: null,
    citations: [],
    usage_percentage: 34,
    last_message_preview: 'The doctor shell is wired and ready.',
    createdAt: now,
    updated_at: now,
    is_patient_scoped: false,
    patient_id: null,
    starter_prompt_id: null,
    has_summarise: false,
  }
}

export const medaskDoctorsClient = {
  apiBaseUrl: MEDASK_API_BASE_URL,

  ensureEnabled(): void {
    assertFeatureEnabled()
  },

  async createSession(params: { email: string; password: string }): Promise<DoctorAuthResponse> {
    assertFeatureEnabled()

    const existingDoctor: DoctorIdentity | null = readDoctor()
    const doctor: DoctorIdentity =
      existingDoctor?.email === params.email ? existingDoctor : defaultDoctor(params.email)
    const session: DoctorSession = defaultSession()

    writeStorage(STORAGE_KEYS.doctor, doctor)
    writeStorage(STORAGE_KEYS.session, session)

    return {
      doctor,
      session,
    }
  },

  async requestPasswordReset(params: { email: string }): Promise<{ email: string }> {
    assertFeatureEnabled()
    writeStorage(STORAGE_KEYS.passwordResetEmail, params.email)
    return { email: params.email }
  },

  async getDoctor(): Promise<DoctorIdentity | null> {
    assertFeatureEnabled()
    return readDoctor()
  },

  async getSession(): Promise<DoctorSession | null> {
    assertFeatureEnabled()
    return readSession()
  },

  async getBootstrap(): Promise<DoctorBootstrapResponse | null> {
    assertFeatureEnabled()

    const doctor: DoctorIdentity | null = readDoctor()
    if (!doctor) {
      return null
    }

    const accessGrant: DoctorAccessGrant | null = readAccessGrant()
    return {
      doctor,
      access_grant: accessGrant,
      sidebar_summary: buildSidebarSummary(doctor),
      usage: defaultUsage(),
      starter_prompts: MEDASK_DOCTORS_STARTER_PROMPTS,
      next_route: buildNextRoute(doctor),
    }
  },

  async updateDoctorProfile(params: { profile: DoctorProfileForm }): Promise<DoctorIdentity> {
    assertFeatureEnabled()

    const doctor: DoctorIdentity = readDoctor() ?? defaultDoctor('priya.sharma@hospital.com')
    const fullName: string = params.profile.full_name.trim()
    const nextDoctor: DoctorIdentity = {
      ...doctor,
      full_name: fullName,
      first_name: fullName.replace(/^Dr\.\s*/, '').split(' ')[0] ?? doctor.first_name,
      country_code: params.profile.country_code,
      primary_specialty_code: params.profile.primary_specialty_code,
      phone_number: params.profile.phone_number ?? '',
      years_in_practice_bucket: params.profile.years_in_practice_bucket ?? '2-5',
      practice_setting: params.profile.practice_setting ?? '',
      medical_registration_number: params.profile.medical_registration_number?.trim() || null,
      profile_completed: true,
    }

    writeStorage(STORAGE_KEYS.doctor, nextDoctor)
    return nextDoctor
  },

  async redeemAccessCode(params: { access_code: string }): Promise<DoctorAccessGrant> {
    assertFeatureEnabled()

    const normalized: string = trimAndNormalizeAccessCode(params.access_code)
    if (!normalized) {
      throw new Error('Enter the partner code shared with you.')
    }

    if (normalized !== 'SUNPHARMA2026') {
      throw new Error('That code is invalid or expired. Please check it and try again.')
    }

    const doctor: DoctorIdentity = readDoctor() ?? defaultDoctor('priya.sharma@hospital.com')
    const nextDoctor: DoctorIdentity = {
      ...doctor,
      access_granted: true,
    }
    const accessGrant: DoctorAccessGrant = buildAccessGrant()

    writeStorage(STORAGE_KEYS.doctor, nextDoctor)
    writeStorage(STORAGE_KEYS.accessGrant, accessGrant)

    return accessGrant
  },

  async listConversations(): Promise<DoctorsConversationSummary[]> {
    assertFeatureEnabled()
    return buildConversationSummaries(readConversations())
  },

  async getConversation(params: {
    conversationId: string
  }): Promise<DoctorsConversationDetail | null> {
    assertFeatureEnabled()
    const conversations: DoctorsConversationDetail[] = readConversations()
    return (
      conversations.find(
        (conversation: DoctorsConversationDetail): boolean =>
          conversation.id === params.conversationId,
      ) ?? null
    )
  },

  async createConversationFromPrompt(params: {
    promptId: string
  }): Promise<DoctorsConversationDetail> {
    assertFeatureEnabled()

    const prompt: DoctorsStarterPrompt | undefined = MEDASK_DOCTORS_STARTER_PROMPTS.find(
      (item: DoctorsStarterPrompt): boolean => item.id === params.promptId,
    )
    if (!prompt) {
      throw new Error('Starter prompt not found.')
    }

    const conversation: DoctorsConversationDetail = buildConversationFromPrompt(prompt)
    const conversations: DoctorsConversationDetail[] = [conversation, ...readConversations()]
    writeConversations(conversations)
    return conversation
  },

  async createConversationFromQuestion(params: {
    question: string
  }): Promise<DoctorsConversationDetail> {
    assertFeatureEnabled()
    const conversation: DoctorsConversationDetail = buildConversationFromQuestion(params.question)
    const conversations: DoctorsConversationDetail[] = [conversation, ...readConversations()]
    writeConversations(conversations)
    return conversation
  },

  async continueConversation(params: {
    conversationId: string
    question: string
  }): Promise<DoctorsConversationDetail> {
    assertFeatureEnabled()

    const nextQuestion: string = params.question.trim()
    const conversations: DoctorsConversationDetail[] = readConversations().map(
      (conversation: DoctorsConversationDetail): DoctorsConversationDetail => {
        if (conversation.id !== params.conversationId) {
          return conversation
        }

        const updatedConversation: DoctorsConversationDetail =
          buildConversationFromQuestion(nextQuestion)
        return {
          ...conversation,
          question: updatedConversation.question,
          answer_text: updatedConversation.answer_text,
          answer_html: updatedConversation.answer_html,
          takeaway: updatedConversation.takeaway,
          citations: updatedConversation.citations,
          last_message_preview: updatedConversation.last_message_preview,
          updated_at: new Date().toISOString(),
          starter_prompt_id: null,
        }
      },
    )
    writeConversations(conversations)

    const updatedConversation: DoctorsConversationDetail | undefined = conversations.find(
      (conversation: DoctorsConversationDetail): boolean =>
        conversation.id === params.conversationId,
    )
    if (!updatedConversation) {
      throw new Error('Conversation not found.')
    }

    return updatedConversation
  },

  async renameConversation(params: {
    conversationId: string
    title: string
  }): Promise<DoctorsConversationDetail> {
    assertFeatureEnabled()

    const nextTitle: string = params.title.trim()
    if (!nextTitle) {
      throw new Error('Chat title cannot be empty.')
    }

    const conversations: DoctorsConversationDetail[] = readConversations().map(
      (conversation: DoctorsConversationDetail): DoctorsConversationDetail => {
        if (conversation.id !== params.conversationId) {
          return conversation
        }

        return {
          ...conversation,
          title: nextTitle,
          updated_at: new Date().toISOString(),
        }
      },
    )
    writeConversations(conversations)
    const updatedConversation: DoctorsConversationDetail | undefined = conversations.find(
      (conversation: DoctorsConversationDetail): boolean =>
        conversation.id === params.conversationId,
    )

    if (!updatedConversation) {
      throw new Error('Conversation not found.')
    }

    return updatedConversation
  },

  async deleteConversation(params: { conversationId: string }): Promise<void> {
    assertFeatureEnabled()
    const conversations: DoctorsConversationDetail[] = readConversations().filter(
      (conversation: DoctorsConversationDetail): boolean =>
        conversation.id !== params.conversationId,
    )
    writeConversations(conversations)
  },

  async getUsage(): Promise<DoctorsUsageSnapshot> {
    assertFeatureEnabled()
    return defaultUsage()
  },

  async getSidebarSummary(): Promise<DoctorSidebarSummary> {
    assertFeatureEnabled()
    const doctor: DoctorIdentity = readDoctor() ?? defaultDoctor('priya.sharma@hospital.com')
    return buildSidebarSummary(doctor)
  },

  async search(params: { query: string }): Promise<DoctorsSearchResult[]> {
    assertFeatureEnabled()

    const normalizedQuery: string = params.query.trim().toLowerCase()
    const chatResults: DoctorsSearchResult[] = buildConversationSummaries(readConversations())
      .filter((conversation: DoctorsConversationSummary): boolean => {
        if (!normalizedQuery) {
          return true
        }

        const haystack: string =
          `${conversation.title} ${conversation.last_message_preview ?? ''}`.toLowerCase()
        return haystack.includes(normalizedQuery)
      })
      .map((conversation: DoctorsConversationSummary): DoctorsSearchResult => ({
        type: 'chat',
        id: conversation.id,
        title: conversation.title,
        meta: 'Today',
      }))

    const patientResults: DoctorsSearchResult[] = MEDASK_DOCTORS_SEED_PATIENT_RESULTS.filter(
      (patient: DoctorsSearchResult): boolean => {
        if (!normalizedQuery) {
          return true
        }

        return `${patient.title} ${patient.meta}`.toLowerCase().includes(normalizedQuery)
      },
    )

    return [...patientResults, ...chatResults]
  },

  async signOut(): Promise<void> {
    assertFeatureEnabled()
    localStorage.removeItem(STORAGE_KEYS.doctor)
    localStorage.removeItem(STORAGE_KEYS.session)
    localStorage.removeItem(STORAGE_KEYS.accessGrant)
    localStorage.removeItem(STORAGE_KEYS.passwordResetEmail)
    localStorage.removeItem('medask_doctors_api_tokens')
  },

  resetMockState(): void {
    localStorage.removeItem(STORAGE_KEYS.doctor)
    localStorage.removeItem(STORAGE_KEYS.session)
    localStorage.removeItem(STORAGE_KEYS.accessGrant)
    localStorage.removeItem(STORAGE_KEYS.conversations)
    localStorage.removeItem(STORAGE_KEYS.passwordResetEmail)
  },
}
