import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import type { DoctorBootstrapResponse } from '@/types/medaskDoctors'

interface BootstrapFixtureOptions {
  readonly doctor?: Partial<DoctorBootstrapResponse['doctor']>
}
/** Bootstrap returned through the real HTTP client, not patched auth internals. */
function bootstrapFixture(
  options: BootstrapFixtureOptions = {},
): DoctorBootstrapResponse {
  return {
    doctor: {
      id: 'doctor-1',
      email: 'priya@example.com',
      full_name: 'Dr. Priya Sharma',
      first_name: 'Priya',
      country_code: 'IN',
      primary_specialty_code: 'cardiology',
      phone_number: '',
      years_in_practice_bucket: '',
      practice_setting: '',
      medical_registration_number: null,
      profile_completed: true,
      access_granted: true,
      ...options.doctor,
    },
    access_grant: null,
    sidebar_summary: {
      doctor_name: 'Dr. Priya Sharma',
      specialty_label: 'Cardiology',
      location_label: 'IN',
      initials: 'PS',
    },
    usage: { used_percentage: 0, resets_at_label: 'Resets at 12:00 AM' },
    starter_prompts: [],
    next_route: '/welcome',
  }
}
interface AuthHttpOptions {
  readonly failingPath?: string
  readonly bootstrap?: DoctorBootstrapResponse
}
interface AuthRequest {
  readonly path: string
  readonly body: unknown
}
/** Record HTTP requests while preserving the real client and all auth/chat state owners. */
function recordAuthHttp(options: AuthHttpOptions = {}): AuthRequest[] {
  const requests: AuthRequest[] = []
  vi.stubGlobal(
    'fetch',
    async (url: string, init: RequestInit): Promise<Response> => {
      const path: string = url.split('/api/v1')[1] ?? url
      requests.push({
        path,
        body: init.body ? (JSON.parse(String(init.body)) as unknown) : null,
      })
      if (path === options.failingPath)
        return new Response(
          JSON.stringify({
            errors: { msg: ['invalid_credentials'], code: 'invalid' },
          }),
          { status: 400 },
        )
      const data: unknown =
        path === '/onboarding/bootstrap'
          ? (options.bootstrap ?? bootstrapFixture())
          : path.includes('/login') ||
              path.includes('/register') ||
              path === '/auth/refresh' ||
              path === '/auth/google'
            ? { ...(path === '/auth/google' ? { outcome: 'authenticated' } : {}), access_token: 'test-access', refresh_token: 'test-refresh' }
            : { message: 'ok' }
      return new Response(
        JSON.stringify({ data, errors: { msg: [], code: null } }),
      )
    },
  )
  return requests
}
describe('useMedaskDoctorsAuthStore', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
    medaskDoctorsApiClient.clearTokens()
  })
  afterEach((): void => {
    vi.unstubAllGlobals()
    medaskDoctorsApiClient.clearTokens()
  })
  it('reports a plugin enabled when the bootstrap switches it on (27.b IP-3)', async (): Promise<void> => {
    recordAuthHttp({
      bootstrap: { ...bootstrapFixture(), plugins: { summary: { enabled: true }, notes: { enabled: false } } },
    })
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> = useMedaskDoctorsAuthStore()

    await store.login({ email: 'priya@example.com', password: 'pass-12345678' })

    expect(store.isPluginEnabled('summary')).toBe(true)
    expect(store.isPluginEnabled('notes')).toBe(false)
    expect(store.isPluginEnabled('unknown')).toBe(false)
  })
  it('reports every plugin disabled when the bootstrap carries no plugins', async (): Promise<void> => {
    recordAuthHttp()
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> = useMedaskDoctorsAuthStore()

    await store.login({ email: 'priya@example.com', password: 'pass-12345678' })

    expect(store.isPluginEnabled('summary')).toBe(false)
  })
  it('signs in via login() and loads the bootstrap', async (): Promise<void> => {
    recordAuthHttp()
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.login({
      email: 'priya@example.com',
      password: 'pass-12345678',
    })
    expect(store.doctor?.email).toBe('priya@example.com')
    expect(store.isSignedIn).toBe(true)
  })
  it('flags an expired session when a signed-in request is refused and cannot be renewed', async (): Promise<void> => {
    recordAuthHttp()
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.login({ email: 'priya@example.com', password: 'pass-12345678' })
    expect(store.isSessionExpired).toBe(false)

    // From here the server refuses everything, including the renewal.
    vi.stubGlobal('fetch', async (): Promise<Response> => new Response('{}', { status: 401 }))
    await expect(medaskDoctorsApiClient.doctorsMe.usage()).rejects.toThrow('Session expired')
    expect(store.isSessionExpired).toBe(true)

    await store.signOut()
    expect(store.isSessionExpired).toBe(false)
    expect(store.isSignedIn).toBe(false)
  })
  it('tells "the server is down" apart from "signed out" when the page loads', async (): Promise<void> => {
    vi.stubGlobal('fetch', async (): Promise<Response> => {
      throw new TypeError('Failed to fetch')
    })
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.hydrate()
    expect(store.isServerUnavailable).toBe(true)
    expect(store.isSignedIn).toBe(false)
  })
  it('treats a refused renewal on page load as plain signed out', async (): Promise<void> => {
    vi.stubGlobal('fetch', async (): Promise<Response> => new Response('{}', { status: 401 }))
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.hydrate()
    expect(store.isServerUnavailable).toBe(false)
    expect(store.isSessionExpired).toBe(false)
  })
  it('login() propagates the error when credentials are wrong — no silent fallback', async (): Promise<void> => {
    const requests: AuthRequest[] = recordAuthHttp({
      failingPath: '/auth/email-password/login',
    })
    await expect(
      useMedaskDoctorsAuthStore().login({
        email: 'bad@example.com',
        password: 'wrong',
      }),
    ).rejects.toThrow('invalid_credentials')
    expect(
      requests.map((request: AuthRequest): string => request.path),
    ).toEqual(['/auth/email-password/login'])
  })
  it('registers a new account via register() and loads the bootstrap', async (): Promise<void> => {
    recordAuthHttp({
      bootstrap: bootstrapFixture({ doctor: { profile_completed: false } }),
    })
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.register({
      email: 'new@example.com',
      password: 'pass-12345678',
    })
    expect(store.isSignedIn).toBe(true)
    expect(store.profileCompleted).toBe(false)
  })
  it('clears every auth field on sign-out', async (): Promise<void> => {
    const requests: AuthRequest[] = recordAuthHttp()
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.login({
      email: 'priya@example.com',
      password: 'pass-12345678',
    })
    expect(store.doctor).not.toBeNull()
    await store.signOut()
    expect(
      requests.filter(
        (request: AuthRequest): boolean => request.path === '/auth/logout',
      ),
    ).toHaveLength(1)
    expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
    expect(store.doctor).toBeNull()
    expect(store.session).toBeNull()
    expect(store.accessGrant).toBeNull()
    expect(store.usage).toBeNull()
    expect(store.starterPrompts).toEqual([])
    expect(store.passwordResetEmail).toBeNull()
    expect(store.isSignedIn).toBe(false)
  })
  it('records the password-reset email on request', async (): Promise<void> => {
    recordAuthHttp()
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.requestPasswordReset({ email: 'priya@example.com' })
    expect(store.passwordResetEmail).toBe('priya@example.com')
  })
  it('returns false when reset-token verification rejects', async (): Promise<void> => {
    recordAuthHttp({ failingPath: '/auth/forgot-password-verifications' })
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await expect(
      store.verifyPasswordResetToken({ token: 'opaque-token' }),
    ).resolves.toBe(false)
    expect(store.isLoading).toBe(false)
  })
  it('clears reset loading when the reset request rejects', async (): Promise<void> => {
    recordAuthHttp({ failingPath: '/auth/password-resets' })
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await expect(
      store.resetPassword({
        token: 'opaque-token',
        password: 'pass-12345678',
        passwordConfirmation: 'pass-12345678',
      }),
    ).rejects.toThrow('invalid_credentials')
    expect(store.isLoading).toBe(false)
  })
  it('saves the profile and refreshes the bootstrap', async (): Promise<void> => {
    const requests: AuthRequest[] = recordAuthHttp()
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    await store.saveProfile({
      profile: {
        full_name: 'Dr. Priya Sharma',
        country_code: 'IN',
        primary_specialty_code: 'cardiology',
        phone_number: '+919876543210',
      },
    })
    expect(
      requests.filter(
        (request: AuthRequest): boolean => request.path === '/profile',
      ),
    ).toHaveLength(1)
    expect(store.doctor?.primary_specialty_code).toBe('cardiology')
  })
  it('signInWithGoogle() sends the credential and loads the bootstrap', async (): Promise<void> => {
    const requests: AuthRequest[] = recordAuthHttp({
      bootstrap: bootstrapFixture({ doctor: { profile_completed: false } }),
    })
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> = useMedaskDoctorsAuthStore()
    await store.signInWithGoogle({ credential: 'google-id-token' })
    expect(requests[0]).toEqual({ path: '/auth/google', body: { credential: 'google-id-token' } })
    expect(store.isSignedIn).toBe(true)
    expect(store.profileCompleted).toBe(false)
    expect(store.isLoading).toBe(false)
  })
  it('signInWithGoogle() propagates backend errors and stays signed out', async (): Promise<void> => {
    recordAuthHttp({ failingPath: '/auth/google' })
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> = useMedaskDoctorsAuthStore()
    await expect(store.signInWithGoogle({ credential: 'bad' })).rejects.toThrow('invalid_credentials')
    expect(store.isSignedIn).toBe(false)
    expect(store.isLoading).toBe(false)
  })
  it('routes to /profile, then /coupon, then /chat based on completion', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    store.doctor = bootstrapFixture({
      doctor: { profile_completed: false, access_granted: false },
    }).doctor
    expect(store.nextRouteAfterSignIn()).toBe('/profile')
    store.doctor = bootstrapFixture({
      doctor: { profile_completed: true, access_granted: false },
    }).doctor
    expect(store.nextRouteAfterSignIn()).toBe('/coupon')
    store.doctor = bootstrapFixture().doctor
    expect(store.nextRouteAfterSignIn()).toBe('/chat')
  })
})
