<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { DOCTORS_PASSWORD_MIN_LENGTH } from '@/lib/doctorsFormValidation'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

type ResetLinkState = 'checking' | 'valid' | 'invalid' | 'success'

const authStore = useMedaskDoctorsAuthStore()
const route = useRoute()
const router = useRouter()
const linkState = ref<ResetLinkState>('checking')
const password = ref<string>('')
const passwordConfirmation = ref<string>('')
const formError = ref<string>('')
const passwordError = ref<string>('')
const confirmationError = ref<string>('')
const showPassword = ref<boolean>(false)
const showConfirmation = ref<boolean>(false)

const token = computed<string | null>((): string | null => {
  const routeToken: unknown = route.params.token
  return typeof routeToken === 'string' && routeToken.length > 0 ? routeToken : null
})

async function verifyLink(): Promise<void> {
  if (!token.value) {
    linkState.value = 'invalid'
    return
  }

  const isValid: boolean = await authStore.verifyPasswordResetToken({ token: token.value })
  linkState.value = isValid ? 'valid' : 'invalid'
}

function passwordsMatch(): boolean {
  return password.value === passwordConfirmation.value
}

async function handleSubmit(): Promise<void> {
  if (authStore.isLoading || !token.value) {
    return
  }

  passwordError.value = ''
  confirmationError.value = ''
  if (password.value.length < DOCTORS_PASSWORD_MIN_LENGTH) {
    passwordError.value = 'Use at least 8 characters.'
    return
  }
  if (!passwordsMatch()) {
    confirmationError.value = 'The two passwords do not match.'
    return
  }

  formError.value = ''
  try {
    await authStore.resetPassword({
      token: token.value,
      password: password.value,
      passwordConfirmation: passwordConfirmation.value,
    })
    password.value = ''
    passwordConfirmation.value = ''
    // Stay on this page and confirm. The doctor moves on with the Sign in button.
    linkState.value = 'success'
  } catch {
    formError.value = 'Unable to reset password. Request a new link and try again.'
  }
}

function clearFieldErrors(): void {
  passwordError.value = ''
  confirmationError.value = ''
}

async function goToSignIn(): Promise<void> {
  await router.replace('/login')
}

onMounted(verifyLink)
</script>

<template>
  <DoctorsSplitHeroLayout
    brand-eyebrow="Account help"
    brand-headline="Choose a new password."
    brand-sub="This sets your MedSyn password. Your Google sign-in, if you use it, is not affected."
  >
    <section aria-live="polite">
      <div v-if="linkState === 'checking'" class="doctors-entry-centered" role="status">
        <div class="doctors-entry-featured-icon is-loading"><DoctorsSpinner :size="20" /></div>
        <h2 class="doctors-reset-title doctors-entry-title">Checking your reset link</h2>
        <p class="doctors-reset-copy doctors-entry-copy">Please wait while we verify your link.</p>
      </div>

      <div v-else-if="linkState === 'invalid'" class="doctors-entry-centered">
        <div class="doctors-entry-featured-icon is-warning">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
        </div>
        <h2 class="doctors-reset-title doctors-entry-title">This link has expired</h2>
        <p class="doctors-reset-copy doctors-entry-copy">Reset links work for 7 minutes and only once. Ask for a new one.</p>
        <RouterLink class="doctors-reset-link doctors-entry-submit" to="/forgot-password">Send a new link</RouterLink>
        <p class="doctors-entry-note">
          <RouterLink class="doctors-reset-link" to="/login">Back to sign in</RouterLink>
        </p>
      </div>

      <div v-else-if="linkState === 'success'" class="doctors-entry-centered">
        <div class="doctors-entry-featured-icon is-success">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <h2 class="doctors-reset-title doctors-entry-title">Password changed</h2>
        <p class="doctors-reset-copy doctors-entry-copy">Sign in with your new password. Other devices have been signed out.</p>
        <button type="button" class="doctors-entry-submit" @click="goToSignIn">
          <span>Sign in</span>
          <DoctorsIcon name="arrow-right" :size="16" />
        </button>
      </div>

      <template v-else>
        <h2 class="doctors-reset-title doctors-entry-title">Set a new password</h2>
        <p class="doctors-reset-copy doctors-entry-copy">Choose a strong password that you do not reuse elsewhere.</p>

        <DoctorsAlert v-if="formError" class="doctors-reset-error doctors-entry-alert" tone="error">
          {{ formError }}
        </DoctorsAlert>

        <form class="doctors-reset-form doctors-entry-form" novalidate @submit.prevent="handleSubmit">
          <div class="doctors-entry-field">
            <label class="doctors-reset-label doctors-entry-label" for="doctor-reset-password">New password</label>
            <div class="doctors-entry-password-row">
              <input
                id="doctor-reset-password"
                v-model="password"
                class="doctors-reset-input doctors-entry-input"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                :aria-invalid="passwordError !== ''"
                :disabled="authStore.isLoading"
                @input="clearFieldErrors"
              />
              <button type="button" class="doctors-entry-show-password" :disabled="authStore.isLoading" @click="showPassword = !showPassword">
                {{ showPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
            <DoctorsFieldError v-if="passwordError">{{ passwordError }}</DoctorsFieldError>
            <p v-else class="doctors-entry-help">At least 8 characters.</p>
          </div>

          <div class="doctors-entry-field">
            <label class="doctors-reset-label doctors-entry-label" for="doctor-reset-password-confirmation">Confirm new password</label>
            <div class="doctors-entry-password-row">
              <input
                id="doctor-reset-password-confirmation"
                v-model="passwordConfirmation"
                class="doctors-reset-input doctors-entry-input"
                :type="showConfirmation ? 'text' : 'password'"
                autocomplete="new-password"
                :aria-invalid="confirmationError !== ''"
                :disabled="authStore.isLoading"
                @input="clearFieldErrors"
              />
              <button type="button" class="doctors-entry-show-password" :disabled="authStore.isLoading" @click="showConfirmation = !showConfirmation">
                {{ showConfirmation ? 'Hide' : 'Show' }}
              </button>
            </div>
            <DoctorsFieldError v-if="confirmationError">{{ confirmationError }}</DoctorsFieldError>
          </div>

          <button
            class="doctors-reset-submit doctors-entry-submit"
            type="submit"
            :class="{ 'is-busy': authStore.isLoading }"
            :disabled="authStore.isLoading"
          >
            <DoctorsSpinner v-if="authStore.isLoading" :size="16" />
            <span>{{ authStore.isLoading ? 'Saving…' : 'Save new password' }}</span>
          </button>
        </form>
      </template>
    </section>
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-entry' as entry;

@include entry.styles;
</style>
