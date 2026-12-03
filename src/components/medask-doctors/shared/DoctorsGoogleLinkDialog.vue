<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

// Callbacks remain valid when the store clears the step and unmounts this dialog.
const props = defineProps<{ onComplete: () => Promise<void>; onFailure: (message: string) => void }>()
const authStore = useMedaskDoctorsAuthStore()
const router = useRouter()
const password = ref<string>('')
const errorMessage = ref<string>('')
const firstControl = ref<HTMLButtonElement | null>(null)
const passwordControl = ref<HTMLInputElement | null>(null)

/** Consent changes presentation only, then focuses the proof field. */
async function confirm(): Promise<void> {
  authStore.confirmGoogleLink()
  await nextTick()
  passwordControl.value?.focus()
}

/** Preserve the step on wrong password; terminal failures return to the entry view. */
async function submit(): Promise<void> {
  errorMessage.value = ''
  if (!password.value) {
    errorMessage.value = 'Enter your current MedAsk password.'
    return
  }
  try {
    await authStore.linkGoogleAccount({ password: password.value })
    password.value = ''
    await props.onComplete()
  } catch (error: unknown) {
    const message: string = error instanceof Error ? error.message : 'Unable to link Google.'
    if (!authStore.googleStep) props.onFailure(message)
    else errorMessage.value = message
  }
}

/** Forget this attempt before opening the existing password recovery flow. */
async function forgotPassword(): Promise<void> {
  authStore.cancelGoogleSignIn()
  await router.push('/forgot-password')
}

onMounted((): void => { firstControl.value?.focus() })
onBeforeUnmount((): void => { password.value = '' })
</script>

<template>
  <div class="google-dialog-backdrop" @keydown.esc.stop.prevent="authStore.cancelGoogleSignIn">
    <section class="google-dialog" role="dialog" aria-modal="true" aria-labelledby="google-link-title">
      <template v-if="authStore.googleStep?.kind === 'link_confirm'">
        <h2 id="google-link-title">Link Google sign-in to your MedAsk account?</h2>
        <p>An account already uses {{ authStore.googleStep.email }}. Your MedAsk password stays unchanged.</p>
        <div class="actions">
          <button type="button" @click="authStore.cancelGoogleSignIn">No</button>
          <button ref="firstControl" type="button" @click="confirm">Yes, link</button>
        </div>
      </template>
      <template v-else>
        <h2 id="google-link-title">Enter your current MedAsk password</h2>
        <p>{{ authStore.googleStep?.email }}</p>
        <form @submit.prevent="submit">
          <label for="google-current-password">Current MedAsk password</label>
          <input id="google-current-password" ref="passwordControl" v-model="password" type="password" autocomplete="current-password" />
          <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
          <a href="/forgot-password" @click.prevent="forgotPassword">Forgot password?</a>
          <div class="actions">
            <button type="button" @click="authStore.cancelGoogleSignIn">Cancel</button>
            <button type="submit" :disabled="authStore.isLoading">Link and sign in</button>
          </div>
        </form>
      </template>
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
