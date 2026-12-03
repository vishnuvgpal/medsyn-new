<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

type ResetLinkState = 'checking' | 'valid' | 'invalid' | 'success'

const authStore = useMedaskDoctorsAuthStore()
const route = useRoute()
const router = useRouter()
const linkState = ref<ResetLinkState>('checking')
const password = ref<string>('')
const passwordConfirmation = ref<string>('')
const formError = ref<string>('')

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
  if (!passwordsMatch()) {
    formError.value = 'The passwords do not match.'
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
    linkState.value = 'success'
    await router.replace('/login')
  } catch {
    formError.value = 'Unable to reset password. Request a new link and try again.'
  }
}

onMounted(verifyLink)
</script>

<template>
  <DoctorsSplitHeroLayout
    brand-top="Account recovery"
    brand-eyebrow="Reset your password"
    brand-headline="Choose a new password"
    brand-sub="Your reset link is short-lived and can only be used once."
  >
    <section aria-live="polite">
      <template v-if="linkState === 'checking'">
        <h2 class="doctors-reset-title">Checking your reset link</h2>
        <p class="doctors-reset-copy">Please wait while we verify your link.</p>
      </template>

      <template v-else-if="linkState === 'invalid'">
        <h2 class="doctors-reset-title">This reset link is invalid or has expired</h2>
        <p class="doctors-reset-copy">Request a new link to reset your password.</p>
        <RouterLink class="doctors-reset-link" to="/forgot-password">Request a new link</RouterLink>
        <RouterLink class="doctors-reset-link" to="/login">Back to sign in</RouterLink>
      </template>

      <template v-else-if="linkState === 'success'">
        <h2 class="doctors-reset-title">Your password has been reset</h2>
        <p class="doctors-reset-copy">Please sign in with your new password.</p>
      </template>

      <template v-else>
        <h2 class="doctors-reset-title">Set a new password</h2>
        <p class="doctors-reset-copy">Choose a strong password that you do not reuse elsewhere.</p>
        <form class="doctors-reset-form" @submit.prevent="handleSubmit">
          <label class="doctors-reset-label" for="doctor-reset-password">New password</label>
          <input
            id="doctor-reset-password"
            v-model="password"
            class="doctors-reset-input"
            type="password"
            autocomplete="new-password"
            minlength="8"
            required
          />
          <label class="doctors-reset-label" for="doctor-reset-password-confirmation">Confirm new password</label>
          <input
            id="doctor-reset-password-confirmation"
            v-model="passwordConfirmation"
            class="doctors-reset-input"
            type="password"
            autocomplete="new-password"
            minlength="8"
            required
          />
          <p v-if="formError" class="doctors-reset-error" role="alert">{{ formError }}</p>
          <button class="doctors-reset-submit" type="submit" :disabled="authStore.isLoading">
            Reset password
          </button>
        </form>
      </template>
    </section>
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
.doctors-reset-title { margin: 0 0 .5rem; color: var(--medask-ink-900); font-size: 1.625rem; font-weight: 700; }
.doctors-reset-copy { margin: 0 0 1.5rem; color: var(--medask-ink-500); line-height: 1.5; }
.doctors-reset-form { display: flex; flex-direction: column; }
.doctors-reset-label { margin-bottom: .5rem; color: var(--medask-ink-700); font-size: .8125rem; font-weight: 600; }
.doctors-reset-input { height: 3rem; margin-bottom: 1.25rem; padding: 0 1rem; border: 1px solid var(--medask-ink-200); border-radius: .75rem; font-size: .9375rem; }
.doctors-reset-submit { height: 3.375rem; border: 0; border-radius: .75rem; background: var(--medask-blue-action); color: #fff; font-size: 1rem; font-weight: 600; }
.doctors-reset-error { margin: 0 0 1rem; color: #b42318; }
.doctors-reset-link { display: block; margin: .75rem 0; color: var(--medask-blue-action); font-weight: 600; text-decoration: none; }
</style>
