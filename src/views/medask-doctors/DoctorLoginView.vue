<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import DoctorsGoogleSignInButton from '@/components/medask-doctors/shared/DoctorsGoogleSignInButton.vue'
import DoctorsGooglePasswordDialog from '@/components/medask-doctors/shared/DoctorsGooglePasswordDialog.vue'
import DoctorsGoogleLinkDialog from '@/components/medask-doctors/shared/DoctorsGoogleLinkDialog.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { MedaskDoctorsApiError } from '@/api/medaskDoctorsApiClient'
import { DOCTORS_EMAIL_FORMAT_MESSAGE, isOfflineError, isValidDoctorEmail } from '@/lib/doctorsFormValidation'
import { PRIVACY_POLICY_PATH, TERMS_AND_CONDITIONS_PATH } from '@/lib/medaskDoctorsLegal'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

const authStore = useMedaskDoctorsAuthStore()
const router = useRouter()
const email = ref<string>('')
const password = ref<string>('')
const showPassword = ref<boolean>(false)
const errorMessage = ref<string>('')
const emailError = ref<string>('')
// 'wrong' is the server's invalid_credentials answer; 'offline' is no connection.
const formError = ref<'wrong' | 'offline' | null>(null)

async function navigateAfterSignIn(): Promise<void> {
  await router.push(authStore.nextRouteAfterSignIn())
}

async function handleSubmit(): Promise<void> {
  errorMessage.value = ''
  formError.value = null
  if (!isValidDoctorEmail(email.value)) {
    emailError.value = DOCTORS_EMAIL_FORMAT_MESSAGE
    return
  }
  if (!password.value.trim()) {
    formError.value = 'wrong'
    return
  }

  try {
    await authStore.login({
      email: email.value.trim(),
      password: password.value,
    })
    await navigateAfterSignIn()
  } catch (error: unknown) {
    if (error instanceof MedaskDoctorsApiError && error.code === 'invalid_credentials') {
      formError.value = 'wrong'
    } else if (isOfflineError(error)) {
      formError.value = 'offline'
    } else {
      errorMessage.value = error instanceof Error ? error.message : 'Unable to sign in right now.'
    }
  }
}

function handleEmailInput(): void {
  emailError.value = ''
}

function handlePasswordInput(): void {
  if (formError.value === 'wrong') {
    formError.value = null
  }
}

async function handleGoogleCredential(credential: string): Promise<void> {
  errorMessage.value = ''
  formError.value = null
  try {
    const outcome: 'authenticated' | 'pending' = await authStore.signInWithGoogle({ credential })
    if (outcome === 'authenticated') await navigateAfterSignIn()
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : 'Google sign-in is unavailable.'
  }
}

function handleGoogleError(message: string): void {
  errorMessage.value = message
}
onBeforeUnmount((): void => { authStore.cancelGoogleSignIn() })
</script>

<template>
  <DoctorsSplitHeroLayout
    brand-eyebrow="Clinical intelligence"
    brand-headline="Evidence-backed answers, cited to the guidelines you trust."
    brand-sub="Sign in to continue. New to MedSyn? Create an account, then your sponsor's access code activates it."
  >
    <h2 class="doctors-entry-title">Sign in to MedSyn</h2>
    <p class="doctors-entry-copy">Use your email and MedSyn password, or continue with Google.</p>

    <DoctorsAlert
      v-if="formError === 'wrong'"
      class="doctors-entry-alert"
      tone="error"
      title="That email and password do not match"
    >
      Check them and try again, or <RouterLink to="/forgot-password">reset your password</RouterLink>.
    </DoctorsAlert>
    <DoctorsAlert
      v-else-if="formError === 'offline'"
      class="doctors-entry-alert"
      tone="warning"
      title="You are offline"
    >
      Check your internet connection, then try again.
    </DoctorsAlert>
    <DoctorsAlert v-else-if="errorMessage" class="doctors-entry-alert" tone="error">
      <span class="doctors-entry-error">{{ errorMessage }}</span>
    </DoctorsAlert>

    <DoctorsGoogleSignInButton @credential="handleGoogleCredential" @error="handleGoogleError" />

    <form class="doctors-entry-form" novalidate @submit.prevent="handleSubmit">
      <div class="doctors-entry-field">
        <label class="doctors-entry-label" for="doctor-login-email">Email</label>
        <input
          id="doctor-login-email"
          v-model="email"
          class="doctors-entry-input"
          type="email"
          placeholder="you@hospital.com"
          autocomplete="email"
          :aria-invalid="emailError !== ''"
          :disabled="authStore.isLoading"
          @input="handleEmailInput"
        />
        <DoctorsFieldError v-if="emailError">{{ emailError }}</DoctorsFieldError>
      </div>

      <div class="doctors-entry-field">
        <div class="doctors-entry-label-row doctors-entry-forgot-row">
          <label class="doctors-entry-label" for="doctor-login-password">Password</label>
          <RouterLink class="doctors-entry-forgot-link" to="/forgot-password">Forgot password?</RouterLink>
        </div>
        <div class="doctors-entry-password-row">
          <input
            id="doctor-login-password"
            v-model="password"
            class="doctors-entry-input"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Your password"
            autocomplete="current-password"
            :disabled="authStore.isLoading"
            @input="handlePasswordInput"
          />
          <button
            type="button"
            class="doctors-entry-show-password"
            :disabled="authStore.isLoading"
            @click="showPassword = !showPassword"
          >
            {{ showPassword ? 'Hide' : 'Show' }}
          </button>
        </div>
      </div>

      <button
        type="submit"
        class="doctors-entry-submit"
        :class="{ 'is-busy': authStore.isLoading }"
        :disabled="authStore.isLoading"
      >
        <template v-if="authStore.isLoading">
          <DoctorsSpinner :size="16" />
          <span>Signing in…</span>
        </template>
        <template v-else>
          <span>Sign in</span>
          <DoctorsIcon name="arrow-right" :size="16" />
        </template>
      </button>
    </form>

    <p class="doctors-entry-switch">
      New to MedSyn?
      <RouterLink class="doctors-entry-inline-link" to="/register">Create an account</RouterLink>
    </p>

    <p class="doctors-entry-legal">
      By continuing you agree to our <RouterLink :to="TERMS_AND_CONDITIONS_PATH" target="_blank" rel="noopener">Terms of Use</RouterLink> and <RouterLink :to="PRIVACY_POLICY_PATH" target="_blank" rel="noopener">Privacy Policy</RouterLink>. MedSyn is for licensed healthcare professionals only.
    </p>
    <DoctorsGooglePasswordDialog v-if="authStore.googleStep?.kind === 'password'" :on-complete="navigateAfterSignIn" :on-failure="handleGoogleError" />
    <DoctorsGoogleLinkDialog v-if="authStore.googleStep?.kind === 'link_confirm' || authStore.googleStep?.kind === 'link_password'" :on-complete="navigateAfterSignIn" :on-failure="handleGoogleError" />
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-entry' as entry;

@include entry.styles;
</style>
