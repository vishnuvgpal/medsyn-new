<script setup lang="ts">
import { ref } from 'vue'

import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

const authStore = useMedaskDoctorsAuthStore()
const email = ref<string>('')
const submitted = ref<boolean>(false)
const errorMessage = ref<string>('')

/**
 * Request a reset link and switch to the "Check your email" state only on success.
 * A refusal (for example an account that signs in only with Google) keeps the
 * form visible and shows the server's message.
 */
async function handleSubmit(): Promise<void> {
  errorMessage.value = ''
  if (!email.value.trim()) {
    return
  }

  try {
    await authStore.requestPasswordReset({ email: email.value.trim() })
    submitted.value = true
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : 'Unable to send a reset link right now.'
  }
}
</script>

<template>
  <DoctorsSplitHeroLayout
    brand-top="Account recovery"
    brand-eyebrow="Reset your password"
    brand-headline="Lost access? We&apos;ll get you back in."
    brand-sub="Reset links are time-limited and audited like every other account action."
  >
    <RouterLink class="doctors-forgot-back" to="/">
      <DoctorsIcon name="chevron-left" :size="14" />
      <span>Back to sign in</span>
    </RouterLink>

    <template v-if="!submitted">
      <h2 class="doctors-forgot-title">Forgot your password?</h2>
      <p class="doctors-forgot-copy">Enter the email tied to your account and we&apos;ll send a reset link.</p>
      <form class="doctors-forgot-form" @submit.prevent="handleSubmit">
        <label class="doctors-forgot-label" for="doctor-forgot-email">Email address</label>
        <input
          id="doctor-forgot-email"
          v-model="email"
          class="doctors-forgot-input"
          type="email"
          placeholder="you@hospital.com"
          autocomplete="email"
        />
        <div v-if="errorMessage" class="doctors-forgot-error" role="alert">{{ errorMessage }}</div>
        <button type="submit" class="doctors-forgot-submit" :disabled="authStore.isLoading">
          Send reset link
        </button>
      </form>
    </template>

    <template v-else>
      <div class="doctors-forgot-success-icon">✓</div>
      <h2 class="doctors-forgot-title">Check your email</h2>
      <p class="doctors-forgot-copy is-success">
        If an account exists for <strong>{{ email }}</strong>, a password reset link is on its way. The link expires in 7 minutes.
      </p>
      <RouterLink class="doctors-forgot-return" to="/">
        ← Back to sign in
      </RouterLink>
    </template>
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
.doctors-forgot-back,
.doctors-forgot-return {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 2rem;
  color: var(--medask-ink-500);
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
}

.doctors-forgot-title {
  margin: 0 0 0.5rem;
  font-size: 1.625rem;
  line-height: 1.22;
  letter-spacing: -0.02em;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-forgot-copy {
  margin: 0 0 1.5rem;
  font-size: 0.90625rem;
  line-height: 1.5;
  color: var(--medask-ink-500);

  &.is-success {
    margin-bottom: 1.75rem;
  }
}

.doctors-forgot-form {
  display: flex;
  flex-direction: column;
}

.doctors-forgot-label {
  margin-bottom: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--medask-ink-700);
}

.doctors-forgot-input {
  width: 100%;
  height: 3rem;
  margin-bottom: 1.25rem;
  padding: 0 1rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  font-size: 0.9375rem;
}

.doctors-forgot-error {
  margin-bottom: 1rem;
  padding: 0.75rem;
  border: 1px solid #f3c4c4;
  border-radius: 0.75rem;
  background-color: #fff1f1;
  font-size: 0.875rem;
  color: #c13f3f;
}

.doctors-forgot-submit {
  width: 100%;
  height: 3.375rem;
  border: 0;
  border-radius: 0.75rem;
  background-color: var(--medask-blue-action);
  color: #fff;
  font-size: 1rem;
  font-weight: 600;
}

.doctors-forgot-success-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.5rem;
  height: 3.5rem;
  margin-bottom: 1.25rem;
  border-radius: 999px;
  background-color: var(--medask-teal-50);
  color: var(--medask-teal-600);
  font-size: 1.25rem;
  font-weight: 700;
}
</style>
