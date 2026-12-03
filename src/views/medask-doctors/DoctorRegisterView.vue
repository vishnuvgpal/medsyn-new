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
import {
  DOCTORS_EMAIL_FORMAT_MESSAGE,
  DOCTORS_PASSWORD_MIN_LENGTH,
  isOfflineError,
  isValidDoctorEmail,
} from '@/lib/doctorsFormValidation'
import { PRIVACY_POLICY_PATH, TERMS_AND_CONDITIONS_PATH } from '@/lib/medaskDoctorsLegal'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

const authStore = useMedaskDoctorsAuthStore()
const router = useRouter()
const email = ref<string>('')
const password = ref<string>('')
const showPassword = ref<boolean>(false)
const errorMessage = ref<string>('')
const emailError = ref<string>('')
const passwordError = ref<string>('')
// 'exists' is the server's email_already_registered answer; 'offline' is no connection.
const formNotice = ref<'exists' | 'offline' | null>(null)

async function navigateAfterSignIn(): Promise<void> {
  await router.push(authStore.nextRouteAfterSignIn())
}

async function handleSubmit(): Promise<void> {
  errorMessage.value = ''
  formNotice.value = null
  emailError.value = isValidDoctorEmail(email.value) ? '' : DOCTORS_EMAIL_FORMAT_MESSAGE
  passwordError.value =
    password.value.length < DOCTORS_PASSWORD_MIN_LENGTH ? 'Use at least 8 characters.' : ''
  if (emailError.value || passwordError.value) {
    return
  }

  try {
    await authStore.register({
      email: email.value.trim(),
      password: password.value,
    })
    await navigateAfterSignIn()
  } catch (error: unknown) {
    if (error instanceof MedaskDoctorsApiError && error.code === 'email_already_registered') {
      formNotice.value = 'exists'
    } else if (isOfflineError(error)) {
      formNotice.value = 'offline'
    } else {
      errorMessage.value = error instanceof Error ? error.message : 'Unable to create account right now.'
    }
  }
}

function handleEmailInput(): void {
  emailError.value = ''
  if (formNotice.value === 'exists') {
    formNotice.value = null
  }
}

function handlePasswordInput(): void {
  passwordError.value = ''
}

async function handleGoogleCredential(credential: string): Promise<void> {
  errorMessage.value = ''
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
    brand-eyebrow="Clinical intelligence, on demand"
    brand-headline="Answers built for doctors, cited to the guidelines you trust."
    brand-sub="Answers anchored in trusted clinical guidelines, curated medical literature and real evidence. Not general internet content."
  >
    <div class="doctors-entry-pill">For verified healthcare professionals</div>
    <h2 class="doctors-entry-title">Create your account</h2>
    <p class="doctors-entry-copy">
      Already have an account?
      <RouterLink class="doctors-entry-inline-link" to="/login">Sign in</RouterLink>
    </p>

    <DoctorsAlert
      v-if="formNotice === 'exists'"
      class="doctors-entry-alert"
      tone="info"
      title="An account with this email already exists"
    >
      <RouterLink to="/login">Sign in</RouterLink> instead, or
      <RouterLink to="/forgot-password">reset your password</RouterLink>.
    </DoctorsAlert>
    <DoctorsAlert
      v-else-if="formNotice === 'offline'"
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
        <label class="doctors-entry-label" for="doctor-register-email">Email address</label>
        <input
          id="doctor-register-email"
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
        <label class="doctors-entry-label" for="doctor-register-password">Password</label>
        <div class="doctors-entry-password-row">
          <input
            id="doctor-register-password"
            v-model="password"
            class="doctors-entry-input"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Create a password"
            autocomplete="new-password"
            :aria-invalid="passwordError !== ''"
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
        <DoctorsFieldError v-if="passwordError">{{ passwordError }}</DoctorsFieldError>
        <p v-else class="doctors-entry-help">At least 8 characters.</p>
      </div>

      <button
        type="submit"
        class="doctors-entry-submit"
        :class="{ 'is-busy': authStore.isLoading }"
        :disabled="authStore.isLoading"
      >
        <template v-if="authStore.isLoading">
          <DoctorsSpinner :size="16" />
          <span>Creating your account…</span>
        </template>
        <template v-else>
          <span>Create account</span>
          <DoctorsIcon name="arrow-right" :size="16" />
        </template>
      </button>
    </form>

    <p class="doctors-entry-legal">
      By creating an account you agree to our <RouterLink :to="TERMS_AND_CONDITIONS_PATH" target="_blank" rel="noopener">Terms of Use</RouterLink> and <RouterLink :to="PRIVACY_POLICY_PATH" target="_blank" rel="noopener">Privacy Policy</RouterLink>. MedSyn is for licensed healthcare professionals only.
    </p>
    <DoctorsGooglePasswordDialog v-if="authStore.googleStep?.kind === 'password'" :on-complete="navigateAfterSignIn" :on-failure="handleGoogleError" />
    <DoctorsGoogleLinkDialog v-if="authStore.googleStep?.kind === 'link_confirm' || authStore.googleStep?.kind === 'link_password'" :on-complete="navigateAfterSignIn" :on-failure="handleGoogleError" />
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-entry' as entry;
@use '@/assets/css/doctors-mixins' as m;

@include entry.styles;

.doctors-entry-pill {
  display: inline-flex;
  margin-bottom: 20px;
  padding: 4px 12px;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
  font-weight: 500;
  @include m.text-sm;
}
</style>
