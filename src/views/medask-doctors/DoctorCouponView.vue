<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import DoctorsStepper from '@/components/medask-doctors/shared/DoctorsStepper.vue'
import { isOfflineError } from '@/lib/doctorsFormValidation'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

/** How long the "Code accepted" panel stays before the doctor lands in chat. */
const ACCEPTED_PAUSE_MS: number = 1400

const accessCode = ref<string>('')
// The server's own message for a refused code: not found, expired, no
// redemptions remaining, inactive, or already redeemed by this email.
const errorMessage = ref<string>('')
const isOffline = ref<boolean>(false)
const isAccepted = ref<boolean>(false)
const authStore = useMedaskDoctorsAuthStore()
const router = useRouter()
let acceptedTimer: number | null = null

const acceptedSummary = computed<string>((): string => {
  const grant = authStore.accessGrant
  if (!grant) {
    return 'Your access is active.'
  }
  const until: Date = new Date(grant.valid_until)
  const untilLabel: string = Number.isNaN(until.getTime())
    ? ''
    : until.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const sponsor: string = grant.sponsor_name ?? 'Your sponsor'
  return untilLabel
    ? `${sponsor} has covered your access until ${untilLabel}.`
    : `${sponsor} has covered your access.`
})

async function handleSubmit(): Promise<void> {
  errorMessage.value = ''
  isOffline.value = false
  if (!accessCode.value.trim()) {
    return
  }

  try {
    await authStore.redeemAccessCode({ accessCode: accessCode.value.trim() })
    isAccepted.value = true
    acceptedTimer = window.setTimeout((): void => {
      void router.push({ name: 'doctors-chat-empty' })
    }, ACCEPTED_PAUSE_MS)
  } catch (error: unknown) {
    if (isOfflineError(error)) {
      isOffline.value = true
      return
    }
    errorMessage.value = error instanceof Error
      ? error.message
      : 'Unable to redeem that code right now.'
  }
}

function handleCodeInput(): void {
  accessCode.value = accessCode.value.toUpperCase()
  errorMessage.value = ''
}

async function handleSignOut(): Promise<void> {
  await authStore.signOut()
  // Navigation is handled by the isSignedIn watcher in DoctorsRouteGate.
}

onBeforeUnmount((): void => {
  if (acceptedTimer !== null) {
    window.clearTimeout(acceptedTimer)
  }
})
</script>

<template>
  <DoctorsSplitHeroLayout
    brand-top="Partner Access"
    brand-eyebrow="Sponsored access"
    brand-headline="Your sponsor has covered your access."
    brand-sub="Enter the code shared with you by your sponsor. The sponsorship determines how long your access runs and what it includes."
  >
    <DoctorsStepper
      :steps="[
        { label: 'Your profile', state: 'done' },
        { label: 'Access', state: 'active' },
      ]"
    />

    <h1 class="doctors-coupon-title">Unlock your MedSyn access</h1>
    <p class="doctors-coupon-copy">
      Enter the partner code shared by your sponsor: a pharmaceutical company, medical society, or hospital group.
    </p>

    <DoctorsAlert v-if="isOffline" class="doctors-coupon-alert" tone="warning" title="You are offline">
      Check your internet connection, then try again.
    </DoctorsAlert>

    <div v-if="isAccepted" class="doctors-coupon-accepted" role="status">
      <div class="doctors-coupon-panel-head">
        <div class="doctors-coupon-accepted-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <div>
          <p class="doctors-coupon-accepted-title">Code accepted</p>
          <p class="doctors-coupon-accepted-copy">{{ acceptedSummary }}</p>
        </div>
      </div>
      <p class="doctors-coupon-accepted-progress">
        <DoctorsSpinner :size="14" />
        <span>Setting up your account…</span>
      </p>
    </div>

    <form v-else class="doctors-coupon-panel" novalidate @submit.prevent="handleSubmit">
      <div class="doctors-coupon-panel-head">
        <div class="doctors-coupon-panel-icon">
          <DoctorsIcon name="gift" :size="18" />
        </div>
        <div>
          <p class="doctors-coupon-panel-eyebrow">Partner access</p>
          <p class="doctors-coupon-panel-title">I have a partner code</p>
        </div>
      </div>

      <label class="doctors-coupon-label" for="doctor-coupon-code">Access code</label>
      <input
        id="doctor-coupon-code"
        v-model="accessCode"
        class="doctors-coupon-input"
        type="text"
        placeholder="E.G. SUNPHARMA-2026"
        autocomplete="off"
        :aria-invalid="errorMessage !== ''"
        :disabled="authStore.isLoading"
        @input="handleCodeInput"
      />
      <DoctorsFieldError v-if="errorMessage">
        <span class="doctors-coupon-error">{{ errorMessage }}</span>
      </DoctorsFieldError>
      <div v-else class="doctors-coupon-help">Codes are case-insensitive. Hyphens are optional.</div>

      <button
        type="submit"
        class="doctors-coupon-submit"
        :class="{ 'is-busy': authStore.isLoading }"
        :disabled="authStore.isLoading || !accessCode.trim()"
      >
        <template v-if="authStore.isLoading">
          <DoctorsSpinner :size="16" />
          <span>Checking code…</span>
        </template>
        <template v-else>
          <span>Verify code and continue</span>
          <DoctorsIcon name="arrow-right" :size="16" />
        </template>
      </button>
    </form>

    <p class="doctors-coupon-note">
      No code? Ask your sponsor contact for one, or
      <a href="mailto:support@medsyn.com">contact support</a>.
    </p>
    <p class="doctors-coupon-actions">
      <RouterLink class="doctors-coupon-back" to="/profile">Back to your profile</RouterLink>
      <span aria-hidden="true">·</span>
      <button type="button" class="doctors-coupon-signout" @click="handleSignOut">Sign out</button>
    </p>
  </DoctorsSplitHeroLayout>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-coupon-title {
  margin: 0 0 6px;
  color: var(--text-primary);
  font-weight: 600;
  @include m.display-xs;
}

.doctors-coupon-copy {
  margin: 0 0 24px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-coupon-alert {
  margin-bottom: 20px;
}

.doctors-coupon-panel {
  padding: 20px;
  border: 1px solid var(--border-accent-subtle);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-accent-subtle);
}

.doctors-coupon-panel-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.doctors-coupon-panel .doctors-coupon-panel-head {
  margin-bottom: 16px;
}

.doctors-coupon-panel-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-xl);
  background-color: var(--bg-primary);
  color: var(--text-accent);
}

.doctors-coupon-panel-eyebrow {
  margin: 0;
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-coupon-panel-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-coupon-label {
  @include m.field-label;
}

.doctors-coupon-input {
  @include m.field-input;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.025em;

  &::placeholder {
    font-family: var(--font-ui);
    letter-spacing: normal;
  }
}

.doctors-coupon-help {
  margin-top: 8px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-coupon-submit {
  @include m.button-primary(true);
  width: 100%;
  margin-top: 16px;
}

.doctors-coupon-accepted {
  padding: 20px;
  border: 1px solid color-mix(in srgb, var(--fg-success-primary) 30%, transparent);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-success-primary);
  color: var(--text-success-primary);
}

.doctors-coupon-accepted-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  background-color: var(--bg-primary);
  color: var(--fg-success-primary);
}

.doctors-coupon-accepted-title {
  margin: 0;
  font-weight: 600;
  @include m.text-md;
}

.doctors-coupon-accepted-copy {
  margin: 0;
  @include m.text-sm;
}

.doctors-coupon-accepted-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 16px 0 0;
  @include m.text-sm;
}

.doctors-coupon-note {
  margin: 24px 0 0;
  color: var(--text-tertiary);
  text-align: center;
  @include m.text-sm;

  a {
    @include m.link;
  }
}

.doctors-coupon-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 12px 0 0;
  color: var(--text-quaternary);
  @include m.text-sm;
}

.doctors-coupon-back,
.doctors-coupon-signout {
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-tertiary);
  font-weight: 500;
  text-decoration: none;

  &:hover {
    color: var(--text-primary);
  }
}
</style>
