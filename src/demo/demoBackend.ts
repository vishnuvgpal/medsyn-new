// A stand-in for the MedSyn server. It answers the same calls the real server
// answers, in the same envelope, so the app runs unchanged on sample data.
import { activeScenario, demoSession, setDemoSession } from '@/demo/demoState'
import { DEMO_CHAT_HANDLERS, demoChatStream } from '@/demo/demoChatBackend'
import { DEMO_PATIENT_HANDLERS, DEMO_PATIENT_MISSING } from '@/demo/demoPatientBackend'
import { demoReportFile } from '@/demo/demoPatientFiles'
import { demoSummaryPdf, readDemoSummary, startDemoSummary } from '@/demo/demoSummary'
import { DEMO_ACCESS_GRANT, DEMO_DOCTOR, DEMO_STARTER_PROMPTS } from '@/demo/demoData'
import type { DemoAnswer, DemoSession } from '@/demo/demoTypes'
import type { DoctorIdentity, DoctorsUsageSnapshot } from '@/types/medaskDoctors'

const API_ROOT: string = '/md/api/v1'
const SESSION_LIFE_MS: number = 2800
const TOKENS = { access_token: 'demo-access-token', refresh_token: 'demo-refresh-token' }

type Handler = (request: { body: Record<string, unknown>; url: URL }) => unknown

function ok(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify({ data, errors: null }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function refusal(status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ data: null, errors: { code, msg: [message] } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

class DemoRefusal extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
  }
}

function doctorFor(session: DemoSession): DoctorIdentity {
  if (session === 'new') {
    return {
      ...DEMO_DOCTOR,
      full_name: '',
      first_name: '',
      primary_specialty_code: '',
      phone_number: '',
      practice_setting: '',
      medical_registration_number: null,
      profile_completed: false,
      access_granted: false,
    }
  }
  if (session === 'no-access') {
    return { ...DEMO_DOCTOR, access_granted: false }
  }
  return DEMO_DOCTOR
}

/**
 * Today's usage and the doctor's credits, in the shape the server sends.
 * Scenario flags: 'usage-<n>' sets the day's percentage; 'credits-unmetered',
 * 'credits-none', 'credits-inactive', 'credits-expired', 'credits-over' and
 * 'credits-gaps' show the other accounting states.
 */
function usage(): DoctorsUsageSnapshot {
  const flags: string[] = activeScenario()?.flags ?? []
  const flag: string | undefined = flags.find((item: string): boolean => item.startsWith('usage-'))
  const daily = {
    used_percentage: flag ? Number(flag.slice('usage-'.length)) : 12,
    resets_at_label: 'Resets at 12:00 AM',
  }
  if (flags.includes('credits-unmetered')) {
    return { ...daily, accounting_enforcement_mode: 'off', allocation_state: 'unmetered' }
  }
  const blocked = (['not_allocated', 'inactive_subscription', 'expired'] as const).find(
    (state): boolean =>
      flags.includes(
        ({ not_allocated: 'credits-none', inactive_subscription: 'credits-inactive', expired: 'credits-expired' } as const)[state],
      ),
  )
  if (blocked) {
    return {
      ...daily,
      accounting_enforcement_mode: 'enforced',
      allocation_state: blocked,
      team_name: 'Apollo Cardiology',
      available_allocation_credits: null,
      doctor_credits_used: null,
      is_over_limit: false,
    }
  }
  const isOver: boolean = flags.includes('credits-over')
  return {
    ...daily,
    accounting_enforcement_mode: 'enforced',
    allocation_state: 'allocated',
    team_name: 'Apollo Cardiology',
    available_allocation_credits: isOver ? -12 : 220,
    doctor_credits_used: isOver ? 262 : 30,
    partially_measured_usage_count: flags.includes('credits-gaps') ? 16 : 0,
    unmeasured_usage_count: flags.includes('credits-gaps') ? 2 : 0,
    is_over_limit: isOver,
  }
}

function bootstrap(): unknown {
  const session: DemoSession = demoSession()
  return {
    doctor: doctorFor(session),
    access_grant: session === 'active' && !activeScenario()?.flags?.includes('no-grant') ? DEMO_ACCESS_GRANT : null,
    sidebar_summary: {
      doctor_name: DEMO_DOCTOR.full_name,
      specialty_label: 'Cardiology',
      location_label: 'Mumbai, India',
      initials: 'PS',
    },
    usage: usage(),
    starter_prompts: DEMO_STARTER_PROMPTS,
    next_route: '/chat',
    // The summary plugin is on unless a state switches it off.
    plugins: { summary: { enabled: !activeScenario()?.flags?.includes('summary-off') } },
  }
}

/** Codes the sample server refuses, with the real server's code and message. */
const REFUSED_ACCESS_CODES: Record<string, { code: string; message: string }> = {
  'OLD-2025': { code: 'expired_access_code', message: 'Access code has expired' },
  'FULL-2026': { code: 'access_code_fully_redeemed', message: 'Access code has no redemptions remaining' },
  'OFF-2026': { code: 'inactive_access_code', message: 'Access code is inactive' },
  'USED-2026': { code: 'duplicate_email_redemption', message: 'Email address has already redeemed this access code' },
}

const HANDLERS: Record<string, Handler> = {
  'POST /auth/refresh': (): unknown => {
    if (demoSession() === 'out') throw new DemoRefusal(401, 'unauthorized', 'Not signed in')
    return TOKENS
  },
  'POST /auth/email-password/login': ({ body }): unknown => {
    if (body.password === 'wrong') {
      throw new DemoRefusal(401, 'invalid_credentials', 'Invalid email or password')
    }
    setDemoSession('active')
    return TOKENS
  },
  'POST /auth/email-password/register': ({ body }): unknown => {
    if (String(body.email).toLowerCase() === 'taken@hospital.com') {
      throw new DemoRefusal(409, 'email_already_registered', 'Email address is already registered')
    }
    setDemoSession('new')
    return TOKENS
  },
  // Google: a known Google account signs straight in. Scenarios swap in the
  // "set a password" and "link to existing account" outcomes.
  'POST /auth/google': (): unknown => {
    setDemoSession('active')
    return { outcome: 'authenticated', ...TOKENS }
  },
  'POST /auth/google-passwords': (): unknown => {
    setDemoSession('new')
    return { outcome: 'authenticated', ...TOKENS }
  },
  'POST /auth/google-links': ({ body }): unknown => {
    if (body.password === 'wrong') {
      throw new DemoRefusal(401, 'invalid_credentials', 'That password is not right. Try again, or reset it.')
    }
    setDemoSession('active')
    return { outcome: 'authenticated', ...TOKENS }
  },
  'POST /auth/logout': (): unknown => {
    setDemoSession('out')
    return {}
  },
  'POST /auth/forgot-password-requests': (): unknown => ({ message: 'ok' }),
  'POST /auth/forgot-password-verifications': ({ body }): unknown => {
    if (body.token === 'expired') {
      throw new DemoRefusal(400, 'invalid_or_expired_password_reset_token', 'This password reset link is invalid or has expired.')
    }
    return { valid: true }
  },
  'POST /auth/password-resets': (): unknown => ({ message: 'ok' }),
  'GET /onboarding/bootstrap': bootstrap,
  'PUT /profile': ({ body }): unknown => {
    if (demoSession() === 'new') setDemoSession('no-access')
    return { ...DEMO_DOCTOR, ...body, status: 'active' }
  },
  'GET /profile': (): unknown => ({ ...doctorFor(demoSession()), status: 'active' }),
  'POST /access/redeem': ({ body }): unknown => {
    const code: string = String(body.access_code ?? '').toUpperCase().replace(/\s/g, '')
    const refused = REFUSED_ACCESS_CODES[code]
    if (refused) throw new DemoRefusal(400, refused.code, refused.message)
    if (code === 'BADCODE' || code.length < 4 || code === 'SUNPHARMA-2062') {
      throw new DemoRefusal(404, 'access_code_not_found', 'Access code not found')
    }
    setDemoSession('active')
    return { id: 'grant-1', grant_type: 'code_redemption', access_code: code, status: 'active' }
  },
  'GET /doctors/me/usage': usage,
  'GET /doctors/me/sidebar-summary': (): unknown => ({
    doctor_name: DEMO_DOCTOR.full_name,
    specialty_label: 'Cardiology',
    location_label: 'Mumbai, India',
    initials: 'PS',
  }),
  ...DEMO_CHAT_HANDLERS,
  ...DEMO_PATIENT_HANDLERS,
}

/** Extra handlers registered by later parts of the sample data. */
export function registerDemoHandlers(handlers: Record<string, Handler>): void {
  Object.assign(HANDLERS, handlers)
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve: () => void): void => {
    window.setTimeout(resolve, ms)
  })
}

async function answer(method: string, url: URL, init: RequestInit | undefined): Promise<Response> {
  const path: string = url.pathname.slice(API_ROOT.length)
  const key: string = `${method} ${path}`
  const override: DemoAnswer | undefined = activeScenario()?.answers?.[key]

  if (override === 'offline') {
    throw new TypeError('Failed to fetch')
  }
  // 'session-expires': a few seconds after the page opens, the server stops accepting the session.
  if (
    activeScenario()?.flags?.includes('session-expires') &&
    performance.now() > SESSION_LIFE_MS &&
    path !== '/auth/logout'
  ) {
    return refusal(401, 'unauthorized', 'Not signed in')
  }

  const streamMatch: RegExpMatchArray | null = path.match(/^\/conversations\/([^/]+)\/chat\/stream$/)
  if (streamMatch && method === 'POST') {
    let streamBody: Record<string, unknown> = {}
    try {
      streamBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
    } catch {
      streamBody = {}
    }
    return demoChatStream({ conversationId: streamMatch[1] ?? '', body: streamBody })
  }
  if (override === 'slow') {
    return new Promise<Response>((): void => undefined)
  }
  // The summary plugin: start or join a generation, read it, and download its PDF.
  const reportFileMatch: RegExpMatchArray | null = path.match(/^\/patients\/([^/]+)\/reports\/([^/]+)\/file$/)
  if (reportFileMatch && method === 'GET') {
    return demoReportFile({ patientId: reportFileMatch[1] ?? '', reportId: reportFileMatch[2] ?? '' })
  }
  const summaryMatch: RegExpMatchArray | null = path.match(/^\/plugins\/summary\/conversations\/([^/]+)\/summary(\.pdf)?$/)
  if (summaryMatch) {
    await pause(160)
    const summaryConversationId: string = summaryMatch[1] ?? ''
    if (summaryMatch[2]) {
      return demoSummaryPdf()
    }
    if (method === 'POST') {
      return ok(startDemoSummary(summaryConversationId))
    }
    const current = readDemoSummary(summaryConversationId)
    return current ? ok(current) : refusal(404, 'not_found', 'No summary yet')
  }
  // A short wait, so loading states can be seen without the app feeling slow.
  await pause(120)
  if (override && override !== 'ok') {
    return refusal(override.status, override.code, override.message)
  }

  const payload: unknown = activeScenario()?.payloads?.[key]
  if (payload !== undefined) {
    return ok(payload)
  }

  const handler: Handler | undefined =
    HANDLERS[key] ??
    Object.entries(HANDLERS).find(([pattern]: [string, Handler]): boolean => {
      const [patternMethod = '', patternPath = ''] = pattern.split(' ')
      if (patternMethod !== method || !patternPath.includes(':')) return false
      const expression: RegExp = new RegExp(`^${patternPath.replace(/:[a-z_]+/g, '[^/]+')}$`)
      return expression.test(path)
    })?.[1]
  if (!handler) {
    return refusal(404, 'not_found', `No sample answer for ${key}`)
  }

  let body: Record<string, unknown> = {}
  if (typeof init?.body === 'string') {
    try {
      body = JSON.parse(init.body) as Record<string, unknown>
    } catch {
      body = {}
    }
  }

  try {
    return ok(handler({ body, url }))
  } catch (error: unknown) {
    if (error instanceof DemoRefusal) {
      return refusal(error.status, error.code, error.message)
    }
    if (error instanceof DEMO_PATIENT_MISSING) {
      return refusal(404, 'patient_not_found', 'Patient not found')
    }
    throw error
  }
}

export function installDemoBackend(): void {
  const realFetch: typeof window.fetch = window.fetch.bind(window)

  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const raw: string = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url: URL = new URL(raw, window.location.origin)
    if (!url.pathname.startsWith(API_ROOT)) {
      return realFetch(input, init)
    }
    const method: string = (init?.method ?? 'GET').toUpperCase()
    return answer(method, url, init)
  }
}
