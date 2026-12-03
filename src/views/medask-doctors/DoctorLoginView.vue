<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import DoctorsGoogleSignInButton from '@/components/medask-doctors/shared/DoctorsGoogleSignInButton.vue'
import DoctorsGooglePasswordDialog from '@/components/medask-doctors/shared/DoctorsGooglePasswordDialog.vue'
import DoctorsGoogleLinkDialog from '@/components/medask-doctors/shared/DoctorsGoogleLinkDialog.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { PRIVACY_POLICY_PATH, TERMS_AND_CONDITIONS_PATH } from '@/lib/medaskDoctorsLegal'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

const authStore = useMedaskDoctorsAuthStore()
const router = useRouter()
const email = ref<string>('')
const password = ref<string>('')
const showPassword = ref<boolean>(false)
const errorMessage = ref<string>('')

async function navigateAfterSignIn(): Promise<void> {
  await router.push(authStore.nextRouteAfterSignIn())
}

async function handleSubmit(): Promise<void> {
  errorMessage.value = ''
  if (!email.value.trim() || !password.value.trim()) {
    errorMessage.value = 'Please enter your email and password.'
    return
  }

  try {
    await authStore.login({
      email: email.value.trim(),
      password: password.value,
    })
    await navigateAfterSignIn()
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : 'Unable to sign in right now.'
  }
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
    brand-top="MedSyn · Beta v2.0"
    brand-eyebrow="Clinical Intelligence, on demand"
    brand-headline="AI that knows medicine — built for doctors."
    brand-sub="Answers anchored in trusted clinical guidelines, curated medical literature, and real evidence. Not general internet fluff."
  >
    <div class="doctors-entry-pill">For verified healthcare professionals</div>
    <h2 class="doctors-entry-title">Sign in to your account</h2>
    <p class="doctors-entry-copy">
      Don&apos;t have an account?
      <RouterLink class="doctors-entry-inline-link" to="/register">Create one here.</RouterLink>
    </p>

    <DoctorsGoogleSignInButton @credential="handleGoogleCredential" @error="handleGoogleError" />

    <form class="doctors-entry-form" @submit.prevent="handleSubmit">
      <label class="doctors-entry-label" for="doctor-login-email">Email address</label>
      <input
        id="doctor-login-email"
        v-model="email"
        class="doctors-entry-input"
        type="email"
        placeholder="you@hospital.com"
        autocomplete="email"
      />

      <label class="doctors-entry-label" for="doctor-login-password">Password</label>
      <div class="doctors-entry-password-row">
        <input
          id="doctor-login-password"
          v-model="password"
          class="doctors-entry-input"
          :type="showPassword ? 'text' : 'password'"
          placeholder="Enter your password"
          autocomplete="current-password"
        />
        <button type="button" class="doctors-entry-show-password" @click="showPassword = !showPassword">
          {{ showPassword ? 'Hide' : 'Show' }}
        </button>
      </div>

      <div class="doctors-entry-forgot-row">
        <RouterLink class="doctors-entry-forgot-link" to="/forgot-password">
          Forgot your password?
        </RouterLink>
      </div>

      <div v-if="errorMessage" class="doctors-entry-error">{{ errorMessage }}</div>

      <button type="submit" class="doctors-entry-submit" :disabled="authStore.isLoading">
        <span v-if="authStore.isLoading">Signing in…</span>
        <template v-else>
          <span>Sign in</span>
          <DoctorsIcon name="arrow-right" :size="16" />
        </template>
      </button>
    </form>

    <p class="doctors-entry-legal">
      By signing in you agree to our <RouterLink :to="TERMS_AND_CONDITIONS_PATH" target="_blank" rel="noopener">Terms of Use</RouterLink> and <RouterLink :to="PRIVACY_POLICY_PATH" target="_blank" rel="noopener">Privacy Policy</RouterLink>.
    </p>
    <DoctorsGooglePasswordDialog v-if="authStore.googleStep?.kind === 'password'" :on-complete="navigateAfterSignIn" :on-failure="handleGoogleError" />
    <DoctorsGoogleLinkDialog v-if="authStore.googleStep?.kind === 'link_confirm' || authStore.googleStep?.kind === 'link_password'" :on-complete="navigateAfterSignIn" :on-failure="handleGoogleError" />
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
.doctors-entry-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.75rem;
  border-radius: 999px;
  background-color: var(--medask-teal-50);
  color: var(--medask-teal-600);
  font-size: 0.75rem;
  font-weight: 600;
}

.doctors-entry-title {
  margin: 0.875rem 0 0.5rem;
  font-size: 1.625rem;
  line-height: 1.22;
  letter-spacing: -0.02em;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-entry-copy {
  margin: 0 0 1.5rem;
  font-size: 0.90625rem;
  line-height: 1.5;
  color: var(--medask-ink-500);
}

.doctors-entry-inline-link {
  color: var(--medask-blue-action);
  text-decoration: none;
  font-weight: 600;
}



.doctors-entry-form {
  display: flex;
  flex-direction: column;
}

.doctors-entry-label {
  margin-bottom: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--medask-ink-700);
}

.doctors-entry-input {
  width: 100%;
  height: 3rem;
  margin-bottom: 1rem;
  padding: 0 1rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  font-size: 0.9375rem;
  color: var(--medask-ink-900);
}

.doctors-entry-password-row {
  position: relative;
}

.doctors-entry-show-password {
  position: absolute;
  top: 0.875rem;
  right: 0.875rem;
  border: 0;
  background-color: transparent;
  color: var(--medask-ink-400);
  font-size: 0.75rem;
  font-weight: 600;
}

.doctors-entry-forgot-row {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 1rem;
}

.doctors-entry-forgot-link {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--medask-blue-action);
  text-decoration: none;
}

.doctors-entry-error {
  margin-bottom: 1rem;
  padding: 0.75rem;
  border: 1px solid #f3c4c4;
  border-radius: 0.75rem;
  background-color: #fff1f1;
  font-size: 0.875rem;
  color: #c13f3f;
}

.doctors-entry-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  height: 3.375rem;
  border: 0;
  border-radius: 0.75rem;
  background-color: var(--medask-blue-action);
  color: #fff;
  font-size: 1rem;
  font-weight: 600;
}

.doctors-entry-legal {
  margin: 1.125rem 0 0;
  text-align: center;
  font-size: 0.71875rem;
  line-height: 1.55;
  color: var(--medask-ink-400);

  a {
    color: var(--medask-ink-500);
    text-decoration: underline;
  }
}
</style>
