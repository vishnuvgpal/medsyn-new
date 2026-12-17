import { computed, ref } from 'vue'
import type { Ref, ComputedRef } from 'vue'
import { defineStore } from 'pinia'

import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'

import { MedaskDoctorsApiError, medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import type {
  GoogleSignInResult,
  GoogleSignInStep,
  DoctorAccessGrant,
  DoctorBootstrapResponse,
  DoctorIdentity,
  DoctorProfileForm,
  DoctorSession,
  DoctorsPluginState,
  DoctorsStarterPrompt,
  DoctorsUsageSnapshot,
} from '@/types/medaskDoctors'

export const useMedaskDoctorsAuthStore = defineStore(
  'medaskDoctorsAuth',
  () => {
    const doctor: Ref<DoctorIdentity | null> = ref<DoctorIdentity | null>(null)
    const session: Ref<DoctorSession | null> = ref<DoctorSession | null>(null)
    const accessGrant: Ref<DoctorAccessGrant | null> =
      ref<DoctorAccessGrant | null>(null)
    const starterPrompts: Ref<DoctorsStarterPrompt[]> = ref<
      DoctorsStarterPrompt[]
    >([])
    const usage: Ref<DoctorsUsageSnapshot | null> =
      ref<DoctorsUsageSnapshot | null>(null)
    /** On/off state of each registered plugin, from the bootstrap (27.b IP-3). */
    const plugins: Ref<Record<string, DoctorsPluginState>> = ref<
      Record<string, DoctorsPluginState>
    >({})
    const isHydrated: Ref<boolean> = ref<boolean>(false)
    const isLoading: Ref<boolean> = ref<boolean>(false)
    /** The session ended while the doctor was working. The app shows "You have been signed out". */
    const isSessionExpired: Ref<boolean> = ref<boolean>(false)
    /** The server could not be reached when the page loaded, so the app could not tell who is signed in. */
    const isServerUnavailable: Ref<boolean> = ref<boolean>(false)
    medaskDoctorsApiClient.onSessionExpired((): void => {
      if (session.value !== null) isSessionExpired.value = true
    })
    const googleStep = ref<GoogleSignInStep | null>(null)
    let pendingGoogleCredential: string | null = null
    let googleAttempt: AbortController | null = null
    const endsGoogleStep: ReadonlySet<string> = new Set(['invalid_google_token', 'google_email_unverified', 'google_sign_in_unavailable', 'google_sign_in_conflict', 'account_deactivated'])
    const passwordResetEmail: Ref<string | null> = ref<string | null>(null)

    const isSignedIn: ComputedRef<boolean> = computed<boolean>(
      (): boolean => session.value !== null,
    )
    const profileCompleted: ComputedRef<boolean> = computed<boolean>(
      (): boolean => doctor.value?.profile_completed === true,
    )
    const accessGranted: ComputedRef<boolean> = computed<boolean>(
      (): boolean => doctor.value?.access_granted === true,
    )
    const doctorFirstName: ComputedRef<string> = computed<string>(
      (): string => doctor.value?.first_name || 'Doctor',
    )

    /**
     * Set when a doctor finishes setting up (profile done and access granted) in
     * this session, so the first chat can say they are all set. Kept in session
     * storage so a reload on the way does not lose it.
     */
    const NEWLY_SET_UP_KEY: string = 'medask_doctors_newly_set_up'

    function noteIfNewlySetUp(wasReady: boolean): void {
      if (wasReady || !profileCompleted.value || !accessGranted.value) {
        return
      }
      try {
        sessionStorage.setItem(NEWLY_SET_UP_KEY, 'true')
      } catch {
        // Storage can be blocked; the message is a nicety, so skip it.
      }
    }

    /** True once, the first time it is asked after a doctor finished setting up. */
    function takeNewlySetUp(): boolean {
      try {
        const isNew: boolean = sessionStorage.getItem(NEWLY_SET_UP_KEY) === 'true'
        sessionStorage.removeItem(NEWLY_SET_UP_KEY)
        return isNew
      } catch {
        return false
      }
    }

    /** Publish chat access only after a session has been established. */
    function openChatAccessWhenSignedIn(): void {
      if (isSignedIn.value) useMedaskDoctorsChatStore().openChatAccess()
    }

    function syncSessionFromTokens(): void {
      session.value = medaskDoctorsApiClient.hasTokens()
        ? { id: 'jwt-session', expires_at: '' }
        : null
    }

    async function refreshBootstrap(): Promise<void> {
      const bootstrap: DoctorBootstrapResponse =
        await medaskDoctorsApiClient.onboarding.bootstrap()
      doctor.value = bootstrap.doctor
      accessGrant.value = bootstrap.access_grant
      starterPrompts.value = bootstrap.starter_prompts
      usage.value = bootstrap.usage
      plugins.value = bootstrap.plugins ?? {}
    }

    /**
     * Restore session on page load.
     *
     * If an access token is already in memory (same-tab navigation), load the
     * bootstrap immediately. Otherwise attempt a cookie-based refresh — the
     * backend sets the `medask_refresh_token` HttpOnly cookie on login/register,
     * so a valid cookie restores the session transparently across page reloads.
     */
    async function hydrate(): Promise<void> {
      if (isHydrated.value) {
        return
      }

      isLoading.value = true
      try {
        const hasMemoryToken: boolean = medaskDoctorsApiClient.hasTokens()
        const isActive: boolean =
          hasMemoryToken || (await medaskDoctorsApiClient.auth.tryRefresh())
        if (isActive) {
          await refreshBootstrap()
          syncSessionFromTokens()
          openChatAccessWhenSignedIn()
        }
      } catch (error: unknown) {
        // No answer at all, or a server error: this is not "signed out".
        isServerUnavailable.value =
          error instanceof TypeError ||
          (error instanceof MedaskDoctorsApiError && error.status >= 500)
        medaskDoctorsApiClient.clearTokens()
        session.value = null
      } finally {
        isHydrated.value = true
        isLoading.value = false
      }
    }

    /**
     * Sign in with email and password.
     *
     * On success the access token is stored in module memory, the bootstrap is
     * loaded, and the session is activated. On failure the error propagates to
     * the caller — no silent auto-register fallback.
     */
    async function login(params: {
      email: string
      password: string
    }): Promise<void> {
      isLoading.value = true
      try {
        await medaskDoctorsApiClient.auth.login({
          email: params.email,
          password: params.password,
        })
        isHydrated.value = false
        await refreshBootstrap()
        syncSessionFromTokens()
        openChatAccessWhenSignedIn()
      } finally {
        isLoading.value = false
      }
    }

    /**
     * Register a new doctor account with email and password.
     *
     * On success the access token is stored in module memory, the bootstrap is
     * loaded, and the session is activated.
     */
    async function register(params: {
      email: string
      password: string
      fullName?: string
    }): Promise<void> {
      isLoading.value = true
      try {
        await medaskDoctorsApiClient.auth.register({
          email: params.email,
          password: params.password,
          full_name: params.fullName,
        })
        isHydrated.value = false
        await refreshBootstrap()
        syncSessionFromTokens()
        openChatAccessWhenSignedIn()
      } finally {
        isLoading.value = false
      }
    }

    /** End the in-memory attempt, including any late network completion. */
    function cancelGoogleSignIn(): void {
      googleAttempt?.abort()
      googleAttempt = null
      pendingGoogleCredential = null
      googleStep.value = null
    }

    /** Consent is a local transition, never a linking request. */
    function confirmGoogleLink(): void {
      if (googleStep.value?.kind !== 'link_confirm') return
      googleStep.value = { kind: 'link_password', email: googleStep.value.email }
    }

    /** Activate the existing onboarding/session path only after authentication. */
    async function finishGoogleSignIn(signal: AbortSignal): Promise<void> {
      pendingGoogleCredential = null
      googleStep.value = null
      isHydrated.value = false
      await refreshBootstrap()
      signal.throwIfAborted()
      syncSessionFromTokens()
      openChatAccessWhenSignedIn()
    }

    /** Start a fresh Google attempt; pending outcomes do not load bootstrap. */
    async function signInWithGoogle(params: { credential: string }): Promise<'authenticated' | 'pending'> {
      if (isLoading.value) throw new Error('Sign-in is already in progress.')
      cancelGoogleSignIn()
      const attempt: AbortController = new AbortController()
      googleAttempt = attempt
      isLoading.value = true
      try {
        const result: GoogleSignInResult = await medaskDoctorsApiClient.auth.google({ ...params, signal: attempt.signal })
        attempt.signal.throwIfAborted()
        if (result.outcome === 'authenticated') {
          await finishGoogleSignIn(attempt.signal)
          return 'authenticated'
        }
        pendingGoogleCredential = params.credential
        googleStep.value = { kind: result.outcome === 'password_required' ? 'password' : 'link_confirm', email: result.email }
        return 'pending'
      } finally {
        isLoading.value = false
      }
    }

    /** Complete only the admitted step; terminal errors discard the credential. */
    async function completeGoogleStep(params: { kind: 'password' | 'link_password'; password: string; passwordConfirmation?: string }): Promise<void> {
      if (isLoading.value || googleStep.value?.kind !== params.kind || !pendingGoogleCredential || !googleAttempt) {
        throw new Error('Continue with Google again')
      }
      const signal: AbortSignal = googleAttempt.signal
      isLoading.value = true
      try {
        if (params.kind === 'password') {
          await medaskDoctorsApiClient.auth.setGooglePassword({ credential: pendingGoogleCredential, password: params.password, passwordConfirmation: params.passwordConfirmation ?? '', signal })
        } else {
          await medaskDoctorsApiClient.auth.linkGoogle({ credential: pendingGoogleCredential, password: params.password, signal })
        }
        await finishGoogleSignIn(signal)
      } catch (error: unknown) {
        if (error instanceof MedaskDoctorsApiError && error.code && endsGoogleStep.has(error.code)) cancelGoogleSignIn()
        throw error
      } finally {
        isLoading.value = false
      }
    }

    /** Save a first MedAsk password using the pending credential. */
    async function setGoogleDoctorPassword(params: { password: string; passwordConfirmation: string }): Promise<void> {
      await completeGoogleStep({ kind: 'password', ...params })
    }

    /** Link only after explicit consent and proof of the current password. */
    async function linkGoogleAccount(params: { password: string }): Promise<void> {
      await completeGoogleStep({ kind: 'link_password', ...params })
    }

    async function requestPasswordReset(params: {
      email: string
    }): Promise<void> {
      isLoading.value = true
      try {
        await medaskDoctorsApiClient.auth.requestPasswordReset({
          email: params.email,
        })
        passwordResetEmail.value = params.email
      } finally {
        isLoading.value = false
      }
    }

    async function verifyPasswordResetToken(params: {
      token: string
    }): Promise<boolean> {
      isLoading.value = true
      try {
        await medaskDoctorsApiClient.auth.verifyPasswordResetToken({
          token: params.token,
        })
        return true
      } catch {
        return false
      } finally {
        isLoading.value = false
      }
    }

    async function resetPassword(params: {
      token: string
      password: string
      passwordConfirmation: string
    }): Promise<void> {
      isLoading.value = true
      try {
        await medaskDoctorsApiClient.auth.resetPassword(params)
      } finally {
        isLoading.value = false
      }
    }

    async function saveProfile(params: {
      profile: DoctorProfileForm
    }): Promise<void> {
      const wasReady: boolean = profileCompleted.value && accessGranted.value
      isLoading.value = true
      try {
        await medaskDoctorsApiClient.profile.update({
          full_name: params.profile.full_name,
          primary_specialty_code: params.profile.primary_specialty_code,
          country_code: params.profile.country_code,
          phone_number: params.profile.phone_number,
          years_in_practice_bucket: params.profile.years_in_practice_bucket,
          practice_setting: params.profile.practice_setting,
          medical_registration_number:
            params.profile.medical_registration_number,
        })
        await refreshBootstrap()
        noteIfNewlySetUp(wasReady)
      } finally {
        isLoading.value = false
      }
    }

    async function redeemAccessCode(params: {
      accessCode: string
    }): Promise<void> {
      const wasReady: boolean = profileCompleted.value && accessGranted.value
      isLoading.value = true
      try {
        await medaskDoctorsApiClient.access.redeem({
          access_code: params.accessCode,
        })
        await refreshBootstrap()
        noteIfNewlySetUp(wasReady)
      } finally {
        isLoading.value = false
      }
    }

    /** Close chat and erase all doctor-specific chat state before awaiting logout. */
    async function signOut(): Promise<void> {
      useMedaskDoctorsChatStore().resetForSignOut()
      await medaskDoctorsApiClient.auth.logout().catch((): void => undefined)
      medaskDoctorsApiClient.clearTokens()
      doctor.value = null
      session.value = null
      accessGrant.value = null
      starterPrompts.value = []
      usage.value = null
      plugins.value = {}
      passwordResetEmail.value = null
      isSessionExpired.value = false
      isHydrated.value = false
    }

    function nextRouteAfterSignIn(): string {
      if (!profileCompleted.value) {
        return '/profile'
      }

      if (!accessGranted.value) {
        return '/coupon'
      }

      return '/chat'
    }

    /**
     * Report whether a plugin's slot should show.
     *
     * @param name - The plugin's registered name, e.g. 'summary'.
     * @returns True only when the bootstrap switched that plugin on.
     */
    function isPluginEnabled(name: string): boolean {
      return plugins.value[name]?.enabled === true
    }

    return {
      doctor,
      session,
      accessGrant,
      starterPrompts,
      usage,
      plugins,
      isPluginEnabled,
      isHydrated,
      isLoading,
      isSessionExpired,
      isServerUnavailable,
      passwordResetEmail,
      isSignedIn,
      profileCompleted,
      accessGranted,
      doctorFirstName,
      hydrate,
      login,
      register,
      signInWithGoogle,
      googleStep,
      cancelGoogleSignIn,
      confirmGoogleLink,
      setGoogleDoctorPassword,
      linkGoogleAccount,
      requestPasswordReset,
      verifyPasswordResetToken,
      resetPassword,
      saveProfile,
      redeemAccessCode,
      refreshBootstrap,
      signOut,
      nextRouteAfterSignIn,
      takeNewlySetUp,
    }
  },
)
