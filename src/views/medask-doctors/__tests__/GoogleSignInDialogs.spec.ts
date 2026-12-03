import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper, type DOMWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import DoctorLoginView from '@/views/medask-doctors/DoctorLoginView.vue'
import DoctorRegisterView from '@/views/medask-doctors/DoctorRegisterView.vue'
import DoctorsGoogleSignInButton from '@/components/medask-doctors/shared/DoctorsGoogleSignInButton.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

import type { GoogleSignInResult } from '@/types/medaskDoctors'

interface RecordedRequest { path: string; body: unknown }
interface PasswordValues { readonly password: string; readonly confirmation?: string }
/** Minimal wire fixture consumed by the onboarding mapper in these journeys. */
interface BootstrapFixture {
  readonly doctor: { readonly id: string; readonly email: string; readonly profile_completed: boolean; readonly access_granted: boolean }
  readonly access_grant: null
  readonly starter_prompts: readonly []
  readonly usage: null
}
const requests: RecordedRequest[] = []
let responses: Response[] = []
let wrapper: VueWrapper
let router: Router

/** Script only the external HTTP boundary; all frontend owners are real. */
function response(data: unknown, code: string | null = null): Response {
  return new Response(JSON.stringify({ data, errors: { code, msg: [code === 'invalid_credentials' ? 'Invalid email or password.' : 'Continue with Google again'] } }), { status: code ? 401 : 200 })
}
const authenticated: Extract<GoogleSignInResult, { outcome: 'authenticated' }> = { outcome: 'authenticated', access_token: 'access', refresh_token: 'refresh' }
const bootstrap: BootstrapFixture = { doctor: { id: 'doctor', email: 'doctor@example.test', profile_completed: false, access_granted: false }, access_grant: null, starter_prompts: [], usage: null }

/** Mount a real entry view and emit the external Google credential event. */
async function start(options: { outcome: string; register?: boolean }): Promise<void> {
  responses.push(response({ outcome: options.outcome, email: 'doctor@example.test' }))
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })
  await router.push(options.register ? '/register' : '/login')
  wrapper = mount(options.register ? DoctorRegisterView : DoctorLoginView, { attachTo: document.body, global: { plugins: [router], stubs: { DoctorsGoogleSignInButton: true } } })
  wrapper.findComponent(DoctorsGoogleSignInButton).vm.$emit('credential', 'google-credential')
  await flushPromises()
}

/** Assert the forbidden effects before authentication, not just modal visibility. */
function expectSignedOut(): void {
  expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
  expect(useMedaskDoctorsAuthStore().session).toBeNull()
  expect(requests.some((request: RecordedRequest): boolean => request.path.includes('bootstrap'))).toBe(false)
  expect(router.currentRoute.value.path).toMatch(/^\/(login|register)$/)
  expect(localStorage.length).toBe(0)
  expect(sessionStorage.length).toBe(0)
}

async function submitPasswords(options: PasswordValues): Promise<void> {
  const inputs: DOMWrapper<HTMLInputElement>[] = wrapper.findAll<HTMLInputElement>('[role="dialog"] input')
  await inputs[0]!.setValue(options.password)
  if (inputs[1]) await inputs[1].setValue(options.confirmation ?? options.password)
  await wrapper.find('[role="dialog"] form').trigger('submit')
  await flushPromises()
}

async function click(label: string): Promise<void> {
  const button: DOMWrapper<HTMLButtonElement> | undefined = wrapper.findAll<HTMLButtonElement>('[role="dialog"] button').find((candidate: DOMWrapper<HTMLButtonElement>): boolean => candidate.text() === label)
  expect(button).toBeDefined()
  await button!.trigger('click')
  await flushPromises()
}

beforeEach((): void => {
  setActivePinia(createPinia())
  medaskDoctorsApiClient.clearTokens()
  localStorage.clear()
  sessionStorage.clear()
  requests.length = 0
  responses = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit): Promise<Response> => {
    requests.push({ path: url.split('/api/v1')[1]!, body: init.body ? JSON.parse(String(init.body)) as unknown : null })
    const next: Response | undefined = responses.shift()
    if (!next) throw new Error(`Unexpected request: ${url}`)
    return next
  })
})
afterEach((): void => { wrapper?.unmount(); medaskDoctorsApiClient.clearTokens(); vi.unstubAllGlobals() })

describe('Google sign-in entry journeys', (): void => {
  it.each([false, true])('first password gates sign-in (register=%s)', async (register: boolean): Promise<void> => {
    await start({ outcome: 'password_required', register })
    expect(wrapper.find('[role="dialog"]').text()).toContain('Set your new MedAsk password')
    expect(wrapper.text()).toContain('This is not your Google or email password.')
    expectSignedOut()
    expect(requests).toHaveLength(1)
    responses.push(response(authenticated), response(bootstrap))
    await submitPasswords({ password: 'new-password' })
    expect(requests[1]).toEqual({ path: '/auth/google-passwords', body: { credential: 'google-credential', password: 'new-password', password_confirmation: 'new-password' } })
    expect(requests.map((item: RecordedRequest): string => item.path)).toEqual(['/auth/google', '/auth/google-passwords', '/onboarding/bootstrap'])
    expect(useMedaskDoctorsAuthStore().isSignedIn).toBe(true)
    expect(useMedaskDoctorsAuthStore().googleStep).toBeNull()
    expect(router.currentRoute.value.path).toBe('/profile')
    expect(localStorage.length + sessionStorage.length).toBe(0)
  })

  it.each([{ password: 'short' }, { password: 'long-password', confirmation: 'different' }])('validates password fields before submit: %j', async (values: PasswordValues): Promise<void> => {
    await start({ outcome: 'password_required' })
    await submitPasswords(values)
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(requests).toHaveLength(1)
    expectSignedOut()
  })

  it('declining link sends nothing and prevents credential reuse', async (): Promise<void> => {
    await start({ outcome: 'link_confirmation_required' })
    expect(wrapper.find('[role="dialog"]').text()).toContain('doctor@example.test')
    await click('No')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    await expect(useMedaskDoctorsAuthStore().linkGoogleAccount({ password: 'current' })).rejects.toThrow()
    expect(requests).toHaveLength(1)
    expectSignedOut()
  })

  it('requires explicit Yes and current password, permits a wrong-password retry', async (): Promise<void> => {
    await start({ outcome: 'link_confirmation_required' })
    await expect(useMedaskDoctorsAuthStore().linkGoogleAccount({ password: 'current' })).rejects.toThrow()
    await click('Yes, link')
    expect(requests).toHaveLength(1)
    expect(wrapper.text()).toContain('Enter your current MedAsk password')
    responses.push(response(null, 'invalid_credentials'))
    await submitPasswords({ password: 'wrong' })
    expect(wrapper.find('[role="alert"]').text()).toBe('Invalid email or password.')
    expectSignedOut()
    responses.push(response(authenticated), response(bootstrap))
    await submitPasswords({ password: 'correct' })
    expect(requests[2]).toEqual({ path: '/auth/google-links', body: { credential: 'google-credential', password: 'correct' } })
    expect(router.currentRoute.value.path).toBe('/profile')
  })

  it.each(['password_required', 'link_confirmation_required'])('expiry closes and clears %s', async (outcome: string): Promise<void> => {
    await start({ outcome })
    if (outcome === 'link_confirmation_required') await click('Yes, link')
    responses.push(response(null, 'invalid_google_token'))
    await submitPasswords({ password: 'new-password' })
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Continue with Google again')
    await expect(useMedaskDoctorsAuthStore().setGoogleDoctorPassword({ password: 'new-password', passwordConfirmation: 'new-password' })).rejects.toThrow()
    expect(requests).toHaveLength(2)
    expectSignedOut()
  })

  it('unmount clears the credential and password form', async (): Promise<void> => {
    await start({ outcome: 'password_required' })
    await wrapper.find('[role="dialog"] input').setValue('private-password')
    expectSignedOut()
    wrapper.unmount()
    expect(useMedaskDoctorsAuthStore().googleStep).toBeNull()
    await expect(useMedaskDoctorsAuthStore().setGoogleDoctorPassword({ password: 'new-password', passwordConfirmation: 'new-password' })).rejects.toThrow()
    expect(requests).toHaveLength(1)
    expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
  })
})


describe('Google attempt lifetime', (): void => {
  it('Escape clears the form and a resumed attempt starts empty', async (): Promise<void> => {
    await start({ outcome: 'password_required' })
    expect(document.activeElement?.id).toBe('google-new-password')
    await wrapper.find('#google-new-password').setValue('private-password')
    await wrapper.find('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(useMedaskDoctorsAuthStore().googleStep).toBeNull()
    expect(requests).toHaveLength(1)
    responses.push(response({ outcome: 'password_required', email: 'doctor@example.test' }))
    wrapper.findComponent(DoctorsGoogleSignInButton).vm.$emit('credential', 'fresh-credential')
    await flushPromises()
    expect((wrapper.find('#google-new-password').element as HTMLInputElement).value).toBe('')
    expectSignedOut()
  })

  it('forgot password discards consent and credential without a linking request', async (): Promise<void> => {
    await start({ outcome: 'link_confirmation_required' })
    await click('Yes, link')
    expect(document.activeElement?.id).toBe('google-current-password')
    await wrapper.find('[role="dialog"] a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/forgot-password')
    expect(useMedaskDoctorsAuthStore().googleStep).toBeNull()
    await expect(useMedaskDoctorsAuthStore().linkGoogleAccount({ password: 'current' })).rejects.toThrow()
    expect(requests).toHaveLength(1)
    expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
  })

  it('cancel while completion is in flight suppresses late tokens, bootstrap and navigation', async (): Promise<void> => {
    await start({ outcome: 'password_required' })
    let resolveResponse: (value: Response) => void = (): void => { throw new Error('not started') }
    vi.stubGlobal('fetch', (url: string, init: RequestInit): Promise<Response> => {
      requests.push({ path: url.split('/api/v1')[1]!, body: JSON.parse(String(init.body)) as unknown })
      return new Promise<Response>((resolve: (value: Response | PromiseLike<Response>) => void): void => { resolveResponse = resolve })
    })
    await submitPasswords({ password: 'private-password' })
    expect(wrapper.find('[type="submit"]:disabled').exists()).toBe(true)
    await click('Cancel')
    resolveResponse(response(authenticated))
    await flushPromises()
    expect(requests).toHaveLength(2)
    expect(useMedaskDoctorsAuthStore().googleStep).toBeNull()
    expectSignedOut()
  })
})
