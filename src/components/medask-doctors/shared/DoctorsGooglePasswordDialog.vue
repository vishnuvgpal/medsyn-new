<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

// Callbacks remain valid when the store clears the step and unmounts this dialog.
const props = defineProps<{ onComplete: () => Promise<void>; onFailure: (message: string) => void }>()
const authStore = useMedaskDoctorsAuthStore()
const password = ref<string>('')
const confirmation = ref<string>('')
const errorMessage = ref<string>('')
// Which field the message belongs to, so it sits under that field.
const errorField = ref<'password' | 'confirmation' | 'form'>('form')
const firstControl = ref<HTMLInputElement | null>(null)

/** Validate locally, then delegate credential ownership to the store. */
async function submit(): Promise<void> {
  errorMessage.value = ''
  if (password.value.length < 8) {
    errorMessage.value = 'Use at least 8 characters.'
    errorField.value = 'password'
    return
  }
  if (password.value !== confirmation.value) {
    errorMessage.value = 'The two passwords do not match.'
    errorField.value = 'confirmation'
    return
  }
  try {
    await authStore.setGoogleDoctorPassword({ password: password.value, passwordConfirmation: confirmation.value })
    clearPasswords()
    await props.onComplete()
  } catch (error: unknown) {
    const message: string = error instanceof Error ? error.message : 'Unable to set password.'
    if (!authStore.googleStep) props.onFailure(message)
    else {
      errorMessage.value = message
      errorField.value = 'form'
    }
  }
}

/** Erase form-owned secrets on every exit. */
function clearPasswords(): void {
  password.value = ''
  confirmation.value = ''
}

onMounted((): void => { firstControl.value?.focus() })
onBeforeUnmount(clearPasswords)
</script>

<template>
  <div class="google-dialog-backdrop" @keydown.esc.stop.prevent="authStore.cancelGoogleSignIn">
    <section class="google-dialog" role="dialog" aria-modal="true" aria-labelledby="google-password-title">
      <div class="google-dialog-icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="4" y="10" width="16" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      </div>
      <h2 id="google-password-title" class="google-dialog-title">Set your MedSyn password</h2>
      <p class="google-dialog-copy">
        <strong>This is not your Google or email password.</strong>
        It lets you sign in with your email as well as with Google.
      </p>
      <p class="google-dialog-email">{{ authStore.googleStep?.email }}</p>
      <form novalidate @submit.prevent="submit">
        <div class="google-dialog-field">
          <label for="google-new-password">New MedSyn password</label>
          <input
            id="google-new-password"
            ref="firstControl"
            v-model="password"
            type="password"
            autocomplete="new-password"
            :aria-invalid="errorMessage !== '' && errorField === 'password'"
            :disabled="authStore.isLoading"
          />
          <DoctorsFieldError v-if="errorMessage && errorField === 'password'">{{ errorMessage }}</DoctorsFieldError>
          <p v-else class="google-dialog-help">At least 8 characters.</p>
        </div>
        <div class="google-dialog-field">
          <label for="google-confirm-password">Confirm password</label>
          <input
            id="google-confirm-password"
            v-model="confirmation"
            type="password"
            autocomplete="new-password"
            :aria-invalid="errorMessage !== '' && errorField === 'confirmation'"
            :disabled="authStore.isLoading"
          />
          <DoctorsFieldError v-if="errorMessage && errorField !== 'password'">{{ errorMessage }}</DoctorsFieldError>
        </div>
        <div class="actions">
          <button type="button" @click="authStore.cancelGoogleSignIn">Cancel</button>
          <button type="submit" :class="{ 'is-busy': authStore.isLoading }" :disabled="authStore.isLoading">
            <DoctorsSpinner v-if="authStore.isLoading" :size="16" />
            {{ authStore.isLoading ? 'Saving…' : 'Save password' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-dialog' as dialog;

@include dialog.styles;
</style>
