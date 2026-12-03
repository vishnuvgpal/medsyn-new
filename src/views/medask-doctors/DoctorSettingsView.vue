<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import {
  DOCTOR_COUNTRIES,
  DOCTOR_PRACTICE_SETTINGS,
  DOCTOR_SPECIALTIES,
  DOCTOR_YEARS_IN_PRACTICE,
  DOCTOR_YEARS_LABELS,
} from '@/lib/medaskDoctorsReferenceData'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorAccessGrant, DoctorProfileForm } from '@/types/medaskDoctors'

const authStore = useMedaskDoctorsAuthStore()
const uiStore = useMedaskDoctorsUiStore()
const saveError = ref<string | null>(null)

const profile = reactive<DoctorProfileForm>({
  full_name: '',
  country_code: 'IN',
  primary_specialty_code: '',
  phone_number: '',
  years_in_practice_bucket: '2-5',
  practice_setting: '',
  medical_registration_number: '',
})

// On a direct visit or browser refresh, the route component is created before
// DoctorsRouteGate finishes restoring the session and loading the bootstrap.
// Keep the form in sync when that asynchronous doctor record arrives instead
// of taking a one-time snapshot of an initially empty store.
watch(
  () => authStore.doctor,
  (doctor): void => {
    if (!doctor) {
      return
    }

    Object.assign(profile, {
      full_name: doctor.full_name ?? '',
      country_code: doctor.country_code || 'IN',
      primary_specialty_code: doctor.primary_specialty_code ?? '',
      phone_number: doctor.phone_number ?? '',
      years_in_practice_bucket: doctor.years_in_practice_bucket || '2-5',
      practice_setting: doctor.practice_setting ?? '',
      medical_registration_number: doctor.medical_registration_number ?? '',
    })
  },
  { immediate: true },
)

const formattedExpiry = computed<string>(() => {
  const validUntil: string | undefined = authStore.accessGrant?.valid_until
  if (!validUntil) {
    return 'No expiry date'
  }

  const expiry: Date = new Date(`${validUntil}T00:00:00`)
  if (Number.isNaN(expiry.getTime())) {
    return validUntil
  }
  return new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(expiry)
})

const ACCESS_TYPE_LABELS: Readonly<Record<DoctorAccessGrant['grant_type'], string>> = {
  sponsored: 'Sponsored access',
  coupon: 'Sponsored access',
  code_redemption: 'Access code',
  subscription: 'Subscription',
}

const accessType = computed<string>(() => {
  const grantType: DoctorAccessGrant['grant_type'] | undefined = authStore.accessGrant?.grant_type
  return grantType ? ACCESS_TYPE_LABELS[grantType] ?? 'Not available' : 'Not available'
})

const accessStatus = computed<string>(() => {
  const status: string | undefined = authStore.accessGrant?.status
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Not available'
})

async function handleSave(): Promise<void> {
  saveError.value = null
  try {
    await authStore.saveProfile({
      profile: {
        ...profile,
        full_name: profile.full_name.trim(),
        phone_number: profile.phone_number?.trim(),
        medical_registration_number: profile.medical_registration_number?.trim(),
      },
    })
    uiStore.showToast({ message: 'Account details saved' })
  } catch (error: unknown) {
    saveError.value = error instanceof Error ? error.message : 'Your changes could not be saved. Please try again.'
  }
}
</script>

<template>
  <DoctorsSidebarShell>
    <DoctorsMobileTopBar title="Account settings" />

    <div class="doctors-settings-page">
      <header class="doctors-settings-header">
        <p class="doctors-settings-eyebrow">Your account</p>
        <h1>Account settings</h1>
        <p>Update your account details and review your current access.</p>
      </header>

      <div class="doctors-settings-layout">
        <nav class="doctors-settings-nav" aria-label="Settings sections">
          <a href="#profile">Profile</a>
          <a href="#specialty-practice">Specialty &amp; practice</a>
          <a href="#subscription">Subscription</a>
        </nav>

        <form class="doctors-settings-content" @submit.prevent="handleSave">
          <section id="profile" class="doctors-settings-section" aria-labelledby="profile-heading">
            <div class="doctors-settings-section-heading">
              <div>
                <h2 id="profile-heading">Profile</h2>
                <p>Keep your personal and professional details up to date.</p>
              </div>
              <span class="doctors-settings-section-icon" aria-hidden="true">
                <DoctorsIcon name="user" :size="18" />
              </span>
            </div>

            <div class="doctors-settings-fields">
              <div class="doctors-settings-field">
                <label for="settings-full-name">Full name</label>
                <input id="settings-full-name" v-model="profile.full_name" type="text" autocomplete="name" required />
              </div>

              <div class="doctors-settings-field">
                <label for="settings-email">Email</label>
                <input id="settings-email" :value="authStore.doctor?.email ?? ''" type="email" autocomplete="email" disabled />
                <p>Your email is your sign-in identity. Contact support if it needs to change.</p>
              </div>

              <div class="doctors-settings-field">
                <label for="settings-phone">Contact number</label>
                <input id="settings-phone" v-model="profile.phone_number" type="tel" autocomplete="tel" required />
                <p>Used for account communication.</p>
              </div>

              <div class="doctors-settings-field">
                <label for="settings-registration">Medical registration number</label>
                <input id="settings-registration" v-model="profile.medical_registration_number" type="text" autocomplete="off" />
                <p>Optional. This is visible to support when they review your account.</p>
              </div>
            </div>
          </section>

          <section id="specialty-practice" class="doctors-settings-section" aria-labelledby="specialty-heading">
            <div class="doctors-settings-section-heading">
              <div>
                <h2 id="specialty-heading">Specialty &amp; practice</h2>
                <p>These are your account details.</p>
              </div>
              <span class="doctors-settings-section-icon" aria-hidden="true">
                <DoctorsIcon name="document" :size="18" />
              </span>
            </div>

            <div class="doctors-settings-fields doctors-settings-fields-grid">
              <div class="doctors-settings-field">
                <label for="settings-specialty">Primary specialty</label>
                <select id="settings-specialty" v-model="profile.primary_specialty_code" required>
                  <option value="" disabled>Select specialty…</option>
                  <option v-for="specialty in DOCTOR_SPECIALTIES" :key="specialty" :value="specialty">{{ specialty }}</option>
                </select>
              </div>

              <div class="doctors-settings-field">
                <label for="settings-country">Country of practice</label>
                <select id="settings-country" v-model="profile.country_code" required>
                  <option v-for="country in DOCTOR_COUNTRIES" :key="country.code" :value="country.code">{{ country.name }}</option>
                </select>
              </div>

              <div class="doctors-settings-field">
                <label for="settings-years">Years in practice</label>
                <select id="settings-years" v-model="profile.years_in_practice_bucket" required>
                  <option v-for="value in DOCTOR_YEARS_IN_PRACTICE" :key="value" :value="value">{{ DOCTOR_YEARS_LABELS[value] }}</option>
                </select>
              </div>

              <div class="doctors-settings-field">
                <label for="settings-practice">Practice setting</label>
                <select id="settings-practice" v-model="profile.practice_setting" required>
                  <option value="" disabled>Select your setting…</option>
                  <option v-for="setting in DOCTOR_PRACTICE_SETTINGS" :key="setting" :value="setting">{{ setting }}</option>
                </select>
              </div>
            </div>
          </section>

          <section id="subscription" class="doctors-settings-section" aria-labelledby="subscription-heading">
            <div class="doctors-settings-section-heading">
              <div>
                <h2 id="subscription-heading">Subscription</h2>
                <p>Your access is managed by the organisation or coupon that provided it.</p>
              </div>
              <span class="doctors-settings-section-icon" aria-hidden="true">
                <DoctorsIcon name="gift" :size="18" />
              </span>
            </div>

            <div v-if="authStore.accessGrant" class="doctors-access-card">
              <div class="doctors-access-card-title">
                <div>
                  <span class="doctors-access-card-label">Current access</span>
                  <strong>{{ accessType }}</strong>
                </div>
                <span class="doctors-access-status">{{ accessStatus }}</span>
              </div>
              <dl>
                <div>
                  <dt>Status</dt>
                  <dd>{{ accessStatus }}</dd>
                </div>
                <div>
                  <dt>Expiry</dt>
                  <dd>{{ formattedExpiry }}</dd>
                </div>
              </dl>
            </div>
            <div v-else class="doctors-access-empty">
              <strong>No active access</strong>
              <p>Contact support if you believe your account should have access.</p>
            </div>
          </section>

          <div class="doctors-settings-save-bar">
            <p v-if="saveError" role="alert">{{ saveError }}</p>
            <button type="submit" :disabled="authStore.isLoading">
              {{ authStore.isLoading ? 'Saving…' : 'Save changes' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </DoctorsSidebarShell>
</template>

<style scoped lang="scss">
.doctors-settings-page {
  min-height: 100vh;
  padding: 3rem clamp(1.5rem, 5vw, 5rem) 5rem;
  background: var(--medask-ink-50);
  scroll-behavior: smooth;
}

.doctors-settings-header {
  max-width: 68rem;
  margin: 0 auto 2rem;

  h1 {
    margin: 0.25rem 0 0.5rem;
    color: var(--medask-navy-900);
    font-size: clamp(1.75rem, 3vw, 2.25rem);
    letter-spacing: -0.035em;
  }

  > p:last-child {
    margin: 0;
    color: var(--medask-ink-500);
    font-size: 0.9375rem;
  }
}

.doctors-settings-eyebrow {
  margin: 0;
  color: var(--medask-teal-600);
  font-size: 0.6875rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.doctors-settings-layout {
  display: grid;
  grid-template-columns: 13rem minmax(0, 1fr);
  gap: 2rem;
  max-width: 68rem;
  margin: 0 auto;
  align-items: start;
}

.doctors-settings-nav {
  position: sticky;
  top: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.875rem;
  background: #fff;

  a {
    padding: 0.75rem;
    border-radius: 0.625rem;
    color: var(--medask-ink-700);
    font-size: 0.8125rem;
    font-weight: 600;
    text-decoration: none;

    &:hover,
    &:focus-visible {
      background: var(--medask-teal-50);
      color: var(--medask-navy-900);
    }
  }
}

.doctors-settings-content {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 1rem;
}

.doctors-settings-section {
  scroll-margin-top: 1.5rem;
  padding: clamp(1.25rem, 3vw, 2rem);
  border: 1px solid var(--medask-ink-200);
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 8px 28px rgba(13, 22, 38, 0.04);
}

.doctors-settings-section-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;

  h2 {
    margin: 0 0 0.25rem;
    color: var(--medask-navy-900);
    font-size: 1.125rem;
  }

  p {
    margin: 0;
    color: var(--medask-ink-500);
    font-size: 0.8125rem;
    line-height: 1.5;
  }
}

.doctors-settings-section-icon {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.75rem;
  background: var(--medask-teal-50);
  color: var(--medask-teal-600);
}

.doctors-settings-fields {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.doctors-settings-fields-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.doctors-settings-field {
  label {
    display: block;
    margin-bottom: 0.4375rem;
    color: var(--medask-ink-700);
    font-size: 0.78125rem;
    font-weight: 700;
  }

  input,
  select {
    width: 100%;
    min-height: 3rem;
    padding: 0 0.875rem;
    border: 1px solid var(--medask-ink-200);
    border-radius: 0.6875rem;
    background: #fff;
    color: var(--medask-ink-900);
    font-size: 0.875rem;
  }

  input:disabled {
    background: var(--medask-ink-50);
    color: var(--medask-ink-500);
    cursor: not-allowed;
    opacity: 1;
  }

  p {
    margin: 0.375rem 0 0;
    color: var(--medask-ink-500);
    font-size: 0.71875rem;
    line-height: 1.45;
  }
}

.doctors-access-card {
  padding: 1.25rem;
  border: 1px solid #bfe3df;
  border-radius: 0.875rem;
  background: linear-gradient(135deg, var(--medask-teal-50), #fff 65%);
}

.doctors-access-card-title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #d2ebe8;

  strong {
    display: block;
    margin-top: 0.25rem;
    color: var(--medask-navy-900);
    font-size: 1rem;
  }
}

.doctors-access-card-label {
  color: var(--medask-ink-500);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.doctors-access-status {
  padding: 0.3rem 0.6rem;
  border-radius: 999px;
  background: #dff2e8;
  color: #176b50;
  font-size: 0.6875rem;
  font-weight: 800;
}

.doctors-access-card dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin: 1rem 0 0;

  div {
    min-width: 0;
  }

  dt {
    margin-bottom: 0.25rem;
    color: var(--medask-ink-500);
    font-size: 0.6875rem;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
    color: var(--medask-ink-800);
    font-size: 0.8125rem;
    font-weight: 650;
  }
}

.doctors-access-empty {
  padding: 1.25rem;
  border: 1px dashed var(--medask-ink-200);
  border-radius: 0.875rem;
  background: var(--medask-ink-50);

  p {
    margin: 0.35rem 0 0;
    color: var(--medask-ink-500);
    font-size: 0.8125rem;
  }
}

.doctors-settings-save-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
  padding-top: 0.25rem;

  p {
    flex: 1;
    margin: 0;
    color: #a82f2f;
    font-size: 0.8125rem;
  }

  button {
    min-height: 3rem;
    padding: 0 1.5rem;
    border: 0;
    border-radius: 0.75rem;
    background: var(--medask-blue-action);
    color: #fff;
    font-size: 0.875rem;
    font-weight: 700;

    &:disabled {
      opacity: 0.6;
    }
  }
}

@media (max-width: 900px) {
  .doctors-settings-layout {
    grid-template-columns: 10.5rem minmax(0, 1fr);
    gap: 1rem;
  }

  .doctors-settings-fields-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 767px) {
  .doctors-settings-page {
    padding: 1.25rem 1rem 6.5rem;
  }

  .doctors-settings-header {
    margin-bottom: 1.25rem;
  }

  .doctors-settings-layout {
    display: block;
  }

  .doctors-settings-nav {
    top: 0;
    z-index: 10;
    flex-direction: row;
    gap: 0.25rem;
    margin: 0 -1rem 1rem;
    padding: 0.625rem 1rem;
    border-width: 1px 0;
    border-radius: 0;
    overflow-x: auto;
    scrollbar-width: none;

    a {
      flex: 0 0 auto;
      min-height: 2.75rem;
      display: inline-flex;
      align-items: center;
    }
  }

  .doctors-settings-section {
    scroll-margin-top: 4.75rem;
  }

  .doctors-settings-save-bar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
    padding: 0.75rem 1rem max(0.75rem, env(safe-area-inset-bottom));
    border-top: 1px solid var(--medask-ink-200);
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 -8px 24px rgba(13, 22, 38, 0.08);

    button {
      width: 100%;
    }

    p {
      position: absolute;
      right: 1rem;
      bottom: calc(100% + 0.35rem);
      left: 1rem;
      padding: 0.5rem;
      border-radius: 0.5rem;
      background: #fff1f1;
    }
  }
}

@media (max-width: 420px) {
  .doctors-access-card dl {
    grid-template-columns: 1fr;
  }
}
</style>
