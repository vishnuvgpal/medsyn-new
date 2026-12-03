<script setup lang="ts">
import { ref } from 'vue'

import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { DOCTORS_EMAIL_FORMAT_MESSAGE, isOfflineError, isValidDoctorEmail } from '@/lib/doctorsFormValidation'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

const authStore = useMedaskDoctorsAuthStore()
const email = ref<string>('')
const submitted = ref<boolean>(false)
const errorMessage = ref<string>('')
const emailError = ref<string>('')
// True when the request never reached the server.
const couldNotSend = ref<boolean>(false)

/**
 * Request a reset link and switch to the "Check your email" state only on success.
 * A refusal (for example an account that signs in only with Google) keeps the
 * form visible and shows the server's message.
 */
async function handleSubmit(): Promise<void> {
  errorMessage.value = ''
  couldNotSend.value = false
  if (!email.value.trim()) {
    return
  }
  if (!isValidDoctorEmail(email.value)) {
    emailError.value = DOCTORS_EMAIL_FORMAT_MESSAGE
    return
  }

  try {
    await authStore.requestPasswordReset({ email: email.value.trim() })
    submitted.value = true
  } catch (error: unknown) {
    if (isOfflineError(error)) {
      couldNotSend.value = true
    } else {
      errorMessage.value = error instanceof Error ? error.message : 'Unable to send a reset link right now.'
    }
  }
}

function handleEmailInput(): void {
  emailError.value = ''
}

function useDifferentEmail(): void {
  submitted.value = false
}
</script>

<template>
  <DoctorsSplitHeroLayout
    brand-eyebrow="Account help"
    brand-headline="Reset your password in a minute."
    brand-sub="We email you a link to set a new MedSyn password. Your chats and settings stay as they are."
  >
    <RouterLink class="doctors-forgot-back doctors-entry-back" to="/">
      <DoctorsIcon name="chevron-left" :size="14" />
      <span>Back to sign in</span>
    </RouterLink>

    <template v-if="!submitted">
      <h2 class="doctors-forgot-title doctors-entry-title">Forgot your password?</h2>
      <p class="doctors-forgot-copy doctors-entry-copy">
        Enter the email you use for MedSyn. We will send you a link to set a new password.
      </p>

      <DoctorsAlert
        v-if="couldNotSend"
        class="doctors-entry-alert"
        tone="error"
        title="We could not send the email"
      >
        Check your connection and try again. If it keeps failing, contact support@medsyn.com.
      </DoctorsAlert>
      <DoctorsAlert v-else-if="errorMessage" class="doctors-forgot-error doctors-entry-alert" tone="error">
        {{ errorMessage }}
      </DoctorsAlert>

      <form class="doctors-forgot-form doctors-entry-form" novalidate @submit.prevent="handleSubmit">
        <div class="doctors-entry-field">
          <label class="doctors-forgot-label doctors-entry-label" for="doctor-forgot-email">Email</label>
          <input
            id="doctor-forgot-email"
            v-model="email"
            class="doctors-forgot-input doctors-entry-input"
            type="email"
            placeholder="you@hospital.com"
            autocomplete="email"
            :aria-invalid="emailError !== ''"
            :disabled="authStore.isLoading"
            @input="handleEmailInput"
          />
          <DoctorsFieldError v-if="emailError">{{ emailError }}</DoctorsFieldError>
        </div>
        <button
          type="submit"
          class="doctors-forgot-submit doctors-entry-submit"
          :class="{ 'is-busy': authStore.isLoading }"
          :disabled="authStore.isLoading"
        >
          <template v-if="authStore.isLoading">
            <DoctorsSpinner :size="16" />
            <span>Sending link…</span>
          </template>
          <template v-else>
            <span>Send reset link</span>
            <DoctorsIcon name="arrow-right" :size="16" />
          </template>
        </button>
      </form>
    </template>

    <div v-else class="doctors-entry-centered">
      <div class="doctors-forgot-success-icon doctors-entry-featured-icon is-info">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-10 6L2 7" />
        </svg>
      </div>
      <h2 class="doctors-forgot-title doctors-entry-title">Check your email</h2>
      <p class="doctors-forgot-copy doctors-entry-copy is-success">
        If <strong>{{ email }}</strong> has a MedSyn account, a reset link is on its way. The link works for 7 minutes.
      </p>
      <button type="button" class="doctors-entry-secondary" @click="useDifferentEmail">Use a different email</button>
      <p class="doctors-entry-note">
        Nothing after a few minutes? Check your spam folder, or
        <button type="button" :disabled="authStore.isLoading" @click="handleSubmit">send it again</button>.
      </p>
      <p class="doctors-entry-note">
        Signed up with Google? You can always
        <RouterLink class="doctors-forgot-return" to="/">continue with Google</RouterLink> instead.
      </p>
    </div>
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-entry' as entry;

@include entry.styles;

.doctors-forgot-copy strong {
  color: var(--text-primary);
  font-weight: 600;
}
</style>
