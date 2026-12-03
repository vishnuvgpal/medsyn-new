<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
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
    errorMessage.value = 'Enter your current MedSyn password.'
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
        <h2 id="google-link-title" class="google-dialog-title">Link Google sign-in to your MedSyn account?</h2>
        <p class="google-dialog-copy">
          An account already uses <strong>{{ authStore.googleStep.email }}</strong>. Your MedSyn password stays unchanged.
        </p>
        <div class="actions">
          <button type="button" @click="authStore.cancelGoogleSignIn">No</button>
          <button ref="firstControl" type="button" class="is-primary" @click="confirm">Yes, link</button>
        </div>
      </template>
      <template v-else>
        <h2 id="google-link-title" class="google-dialog-title">Enter your current MedSyn password</h2>
        <p class="google-dialog-copy">{{ authStore.googleStep?.email }}</p>
        <form novalidate @submit.prevent="submit">
          <div class="google-dialog-field is-first">
            <div class="google-dialog-label-row">
              <label for="google-current-password">Current MedSyn password</label>
              <a href="/forgot-password" @click.prevent="forgotPassword">Forgot password?</a>
            </div>
            <input
              id="google-current-password"
              ref="passwordControl"
              v-model="password"
              type="password"
              autocomplete="current-password"
              :aria-invalid="errorMessage !== ''"
            />
            <DoctorsFieldError v-if="errorMessage">{{ errorMessage }}</DoctorsFieldError>
          </div>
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
@use '@/assets/css/doctors-dialog' as dialog;

@include dialog.styles;

.google-dialog {
  width: min(440px, calc(100vw - 32px));
}

.google-dialog-field.is-first {
  margin-top: 20px;
}

.actions {
  margin-top: 24px;
}
</style>
