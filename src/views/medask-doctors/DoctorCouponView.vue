<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'
import DoctorsStepper from '@/components/medask-doctors/shared/DoctorsStepper.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

const accessCode = ref<string>('')
const errorMessage = ref<string>('')
const authStore = useMedaskDoctorsAuthStore()
const router = useRouter()

async function handleSubmit(): Promise<void> {
  errorMessage.value = ''
  try {
    await authStore.redeemAccessCode({ accessCode: accessCode.value.trim() })
    await router.push('/welcome?flow=partner')
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error
      ? error.message
      : 'Unable to redeem that code right now.'
  }
}

async function handleSignOut(): Promise<void> {
  await authStore.signOut()
  // Navigation is handled by the isSignedIn watcher in DoctorsRouteGate.
}
</script>

<template>
  <DoctorsCenteredFlowLayout step-info="Step 2 of 3">
    <template #header-action>
      <button type="button" class="doctors-coupon-signout" @click="handleSignOut">Sign out</button>
    </template>

    <div class="doctors-coupon-card">
      <DoctorsStepper
        :steps="[
          { label: 'Your profile', state: 'done' },
          { label: 'Access', state: 'active' },
          { label: 'Start', state: 'pending' },
        ]"
      />

      <h1 class="doctors-coupon-title">Unlock your MedAsk access</h1>
      <p class="doctors-coupon-copy">
        Enter the partner code shared by your sponsor — a pharmaceutical company, medical society, or hospital group.
      </p>

      <form @submit.prevent="handleSubmit">
        <div class="doctors-coupon-panel">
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
            placeholder="e.g. SUNPHARMA-2026"
            autocomplete="off"
          />
          <div class="doctors-coupon-help">Codes are case-insensitive. Hyphens are optional.</div>

          <div v-if="errorMessage" class="doctors-coupon-error">{{ errorMessage }}</div>

          <button type="submit" class="doctors-coupon-submit" :disabled="authStore.isLoading">
            Verify code &amp; continue
            <DoctorsIcon name="arrow-right" :size="16" />
          </button>
        </div>
      </form>

      <div class="doctors-coupon-divider">
        <div />
        <span>Or</span>
        <div />
      </div>

      <button type="button" class="doctors-coupon-subscribe" :disabled="!MEDASK_DOCTORS_FLAGS.directSubscription">
        <div class="doctors-coupon-panel-head">
          <div class="doctors-coupon-panel-icon is-muted">
            <DoctorsIcon name="user" :size="18" />
          </div>
          <div>
            <p class="doctors-coupon-panel-eyebrow is-muted">Direct subscription</p>
            <div class="doctors-coupon-panel-title-row">
              <p class="doctors-coupon-panel-title">Subscribe as an individual doctor</p>
              <span v-if="!MEDASK_DOCTORS_FLAGS.directSubscription" class="doctors-coupon-soon">Soon</span>
            </div>
          </div>
        </div>
        <p class="doctors-coupon-subscribe-copy">14-day free trial — 10 questions a day, no card upfront. $25/mo or $250/year after.</p>
      </button>

      <div class="doctors-coupon-actions">
        <button type="button" class="doctors-coupon-back" @click="router.back()">
          <DoctorsIcon name="chevron-left" :size="14" />
          <span>Back</span>
        </button>
      </div>
    </div>
  </DoctorsCenteredFlowLayout>
</template>

<style scoped lang="scss">
.doctors-coupon-signout {
  border: 0;
  background-color: transparent;
  color: var(--medask-ink-500);
  font: inherit;
  cursor: pointer;
  text-decoration: none;
}

.doctors-coupon-card {
  width: min(40rem, 100%);
  padding: 1.5rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 1rem;
  background-color: #fff;
  box-shadow: 0 16px 40px rgba(13, 22, 38, 0.08);
}

.doctors-coupon-title {
  margin: 0 0 0.5rem;
  font-size: 1.625rem;
  line-height: 1.22;
  letter-spacing: -0.02em;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-coupon-copy {
  margin: 0 0 1.5rem;
  font-size: 0.90625rem;
  line-height: 1.5;
  color: var(--medask-ink-500);
}

.doctors-coupon-panel,
.doctors-coupon-subscribe {
  padding: 1.25rem;
  border: 1.5px solid rgba(46, 107, 230, 0.4);
  border-radius: 0.875rem;
  background-color: #f5f9ff;
}

.doctors-coupon-panel-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.doctors-coupon-panel-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.75rem;
  background-color: rgba(46, 107, 230, 0.1);
  color: var(--medask-blue-action);

  &.is-muted {
    background-color: var(--medask-ink-100);
    color: var(--medask-ink-400);
  }
}

.doctors-coupon-panel-eyebrow {
  margin: 0 0 0.125rem;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--medask-blue-action);

  &.is-muted {
    color: var(--medask-ink-400);
  }
}

.doctors-coupon-panel-title,
.doctors-coupon-subscribe-copy {
  margin: 0;
}

.doctors-coupon-panel-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--medask-ink-900);
}

.doctors-coupon-panel-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.doctors-coupon-label {
  display: block;
  margin-bottom: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--medask-ink-700);
}

.doctors-coupon-input {
  width: 100%;
  height: 3rem;
  padding: 0 1rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  font-size: 0.9375rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.doctors-coupon-help,
.doctors-coupon-subscribe-copy {
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--medask-ink-500);
}

.doctors-coupon-help {
  margin-top: 0.5rem;
}

.doctors-coupon-error {
  margin-top: 0.75rem;
  padding: 0.75rem;
  border: 1px solid #f3c4c4;
  border-radius: 0.75rem;
  background-color: #fff1f1;
  color: #c13f3f;
  font-size: 0.875rem;
}

.doctors-coupon-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  height: 3.125rem;
  margin-top: 1rem;
  border: 0;
  border-radius: 0.75rem;
  background-color: var(--medask-blue-action);
  color: #fff;
  font-size: 0.9375rem;
  font-weight: 600;
}

.doctors-coupon-divider {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 1.25rem 0;

  div {
    flex: 1;
    height: 1px;
    background-color: var(--medask-ink-200);
  }

  span {
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--medask-ink-400);
  }
}

.doctors-coupon-subscribe {
  width: 100%;
  text-align: left;
  border-color: var(--medask-ink-200);
  background-color: rgba(245, 248, 251, 0.6);
}

.doctors-coupon-soon {
  display: inline-flex;
  align-items: center;
  padding: 0.1rem 0.35rem;
  border-radius: 0.35rem;
  background-color: var(--medask-ink-200);
  color: var(--medask-ink-500);
  font-size: 0.625rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.doctors-coupon-actions {
  margin-top: 1.25rem;
}

.doctors-coupon-back {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border: 0;
  background-color: transparent;
  color: var(--medask-ink-700);
  font-size: 0.875rem;
  font-weight: 600;
}
</style>
