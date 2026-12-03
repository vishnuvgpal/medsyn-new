<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

// Callbacks remain valid when the store clears the step and unmounts this dialog.
const props = defineProps<{ onComplete: () => Promise<void>; onFailure: (message: string) => void }>()
const authStore = useMedaskDoctorsAuthStore()
const password = ref<string>('')
const confirmation = ref<string>('')
const errorMessage = ref<string>('')
const firstControl = ref<HTMLInputElement | null>(null)

/** Validate locally, then delegate credential ownership to the store. */
async function submit(): Promise<void> {
  errorMessage.value = ''
  if (password.value.length < 8) {
    errorMessage.value = 'Use at least 8 characters.'
    return
  }
  if (password.value !== confirmation.value) {
    errorMessage.value = 'The passwords do not match.'
    return
  }
  try {
    await authStore.setGoogleDoctorPassword({ password: password.value, passwordConfirmation: confirmation.value })
    clearPasswords()
    await props.onComplete()
  } catch (error: unknown) {
    const message: string = error instanceof Error ? error.message : 'Unable to set password.'
    if (!authStore.googleStep) props.onFailure(message)
    else errorMessage.value = message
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
      <h2 id="google-password-title">Set your new MedAsk password</h2>
      <p><strong>This is not your Google or email password.</strong></p>
      <p>{{ authStore.googleStep?.email }}</p>
      <form @submit.prevent="submit">
        <label for="google-new-password">New MedAsk password</label>
        <input id="google-new-password" ref="firstControl" v-model="password" type="password" autocomplete="new-password" />
        <label for="google-confirm-password">Confirm new MedAsk password</label>
        <input id="google-confirm-password" v-model="confirmation" type="password" autocomplete="new-password" />
        <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
        <div class="actions">
          <button type="button" @click="authStore.cancelGoogleSignIn">Cancel</button>
          <button type="submit" :disabled="authStore.isLoading">Save password</button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped lang="scss">
.google-dialog-backdrop { position: fixed; inset: 0; z-index: 1300; display: grid; place-items: center; background: var(--medask-overlay, rgba(13, 22, 38, 0.45)); }
.google-dialog { width: min(27.5rem, calc(100vw - 2rem)); max-height: calc(100vh - 2rem); overflow: auto; padding: 1.5rem; border-radius: 0.875rem; background: var(--medask-white, white); color: var(--medask-ink-900); }
h2 { font-size: 1.25rem; }
form { display: flex; flex-direction: column; gap: 0.75rem; }
input { padding: 0.75rem; border: 1px solid var(--medask-ink-200); border-radius: 0.75rem; }
.actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
button { padding: 0.75rem; border: 1px solid var(--medask-ink-200); border-radius: 0.625rem; }
button[type='submit'] { background: var(--medask-navy-800); color: var(--medask-white, white); }
</style>
