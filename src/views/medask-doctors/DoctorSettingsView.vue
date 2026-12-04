<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { applyDoctorsAppearance, readDoctorsAppearance } from '@/lib/medaskDoctorsAppearance'
import type { DoctorsAppearance } from '@/lib/medaskDoctorsAppearance'
import { CLINICAL_DISCLAIMER_PATH, PRIVACY_POLICY_PATH, TERMS_AND_CONDITIONS_PATH } from '@/lib/medaskDoctorsLegal'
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
const router = useRouter()
const saveError = ref<string | null>(null)
const nameError = ref<string>('')
const phoneError = ref<string>('')
// What the server last gave us, to tell whether anything on the form has changed.
const savedSnapshot = ref<string>('')

const APPEARANCE_OPTIONS: ReadonlyArray<{ value: DoctorsAppearance; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]
const appearance = ref<DoctorsAppearance>(readDoctorsAppearance())

function chooseAppearance(value: DoctorsAppearance): void {
  appearance.value = value
  applyDoctorsAppearance(value)
}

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
    savedSnapshot.value = JSON.stringify(profile)
  },
  { immediate: true },
)

const formattedExpiry = computed<string>(() => {
  const validUntil: string | undefined = authStore.accessGrant?.valid_until
  if (!validUntil) {
    return 'No expiry date'
  }

  const expiry: Date = new Date(validUntil.length === 10 ? `${validUntil}T00:00:00` : validUntil)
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

const isDirty = computed<boolean>((): boolean => JSON.stringify(profile) !== savedSnapshot.value)

/** Days of access left, counted from today. Null when the date cannot be read. */
const daysRemaining = computed<number | null>(() => {
  const validUntil: string | undefined = authStore.accessGrant?.valid_until
  if (!validUntil) {
    return null
  }
  const expiry: Date = new Date(validUntil.length === 10 ? `${validUntil}T00:00:00` : validUntil)
  if (Number.isNaN(expiry.getTime())) {
    return null
  }
  return Math.max(0, Math.ceil((expiry.getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
})

function handleCancel(): void {
  if (savedSnapshot.value) {
    Object.assign(profile, JSON.parse(savedSnapshot.value) as DoctorProfileForm)
  }
  nameError.value = ''
  phoneError.value = ''
  saveError.value = null
}

async function handleSave(): Promise<void> {
  saveError.value = null
  nameError.value = profile.full_name.trim() ? '' : 'Enter your full name.'
  const phone: string = profile.phone_number?.trim() ?? ''
  phoneError.value =
    phone && phone.replace(/\D/g, '').length < 10
      ? 'Enter a full phone number with the country code, like +91 98765 43210.'
      : ''
  if (nameError.value || phoneError.value) {
    return
  }
  try {
    await authStore.saveProfile({
      profile: {
        ...profile,
        full_name: profile.full_name.trim(),
        phone_number: profile.phone_number?.trim(),
        medical_registration_number: profile.medical_registration_number?.trim(),
      },
    })
    savedSnapshot.value = JSON.stringify(profile)
    uiStore.showToast({ message: 'Account details saved' })
  } catch (error: unknown) {
    saveError.value = error instanceof Error ? error.message : 'Your changes could not be saved. Please try again.'
  }
}
</script>

<template>
  <DoctorsSidebarShell>
    <DoctorsMobileTopBar title="Settings" />
    <div class="doctors-settings-page">
      <header class="doctors-settings-header">
        <button type="button" class="doctors-settings-back" aria-label="Back to chat" @click="router.push('/chat')">
          <DoctorsIcon name="chevron-left" :size="16" />
        </button>
        <div class="doctors-settings-header-copy">
          <h1>Account settings</h1>
          <p>Manage your profile, subscription, and account preferences.</p>
        </div>
      </header>

      <div class="doctors-settings-scroll">
        <div class="doctors-settings-layout">
          <nav class="doctors-settings-nav" aria-label="Settings sections">
            <a href="#profile">Profile</a>
            <a href="#specialty-practice">Specialty &amp; practice</a>
            <a href="#appearance">Appearance</a>
            <a href="#subscription">Subscription</a>
            <a href="#legal">Legal and about</a>
          </nav>

          <div class="doctors-settings-content">
            <form class="doctors-settings-form" novalidate @submit.prevent="handleSave">
              <section id="profile" class="doctors-settings-section" aria-labelledby="profile-heading">
                <div class="doctors-settings-section-heading">
                  <h2 id="profile-heading">Profile</h2>
                  <p>Basic details shown on your account and in communications.</p>
                </div>

                <DoctorsAlert v-if="saveError" class="doctors-settings-alert" tone="error">{{ saveError }}</DoctorsAlert>

                <div class="doctors-settings-fields">
                  <div class="doctors-settings-field">
                    <label for="settings-full-name">Full name</label>
                    <div class="doctors-settings-control">
                      <input
                        id="settings-full-name"
                        v-model="profile.full_name"
                        type="text"
                        autocomplete="name"
                        :aria-invalid="nameError !== ''"
                        :disabled="authStore.isLoading"
                        @input="nameError = ''"
                      />
                      <DoctorsFieldError v-if="nameError">{{ nameError }}</DoctorsFieldError>
                    </div>
                  </div>
                  <div class="doctors-settings-field">
                    <div class="doctors-settings-label">
                      <label for="settings-email">Email</label>
                      <p>Your email is your sign-in identity. Contact support if it needs to change.</p>
                    </div>
                    <div class="doctors-settings-control">
                      <input id="settings-email" :value="authStore.doctor?.email ?? ''" type="email" autocomplete="email" disabled />
                    </div>
                  </div>
                  <div class="doctors-settings-field">
                    <div class="doctors-settings-label">
                      <label for="settings-phone">Contact number</label>
                      <p>Used for account communication.</p>
                    </div>
                    <div class="doctors-settings-control">
                      <input
                        id="settings-phone"
                        v-model="profile.phone_number"
                        type="tel"
                        autocomplete="tel"
                        :aria-invalid="phoneError !== ''"
                        :disabled="authStore.isLoading"
                        @input="phoneError = ''"
                      />
                      <DoctorsFieldError v-if="phoneError">{{ phoneError }}</DoctorsFieldError>
                    </div>
                  </div>
                  <div class="doctors-settings-field">
                    <div class="doctors-settings-label">
                      <label for="settings-registration">Medical registration number</label>
                      <p>Optional. This is visible to support when they review your account.</p>
                    </div>
                    <div class="doctors-settings-control">
                      <input
                        id="settings-registration"
                        v-model="profile.medical_registration_number"
                        type="text"
                        autocomplete="off"
                        :disabled="authStore.isLoading"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section id="specialty-practice" class="doctors-settings-section" aria-labelledby="specialty-heading">
                <div class="doctors-settings-section-heading">
                  <h2 id="specialty-heading">Specialty &amp; practice</h2>
                  <p>Shown on your account and used for your records.</p>
                </div>
                <div class="doctors-settings-fields doctors-settings-fields-grid">
                  <div class="doctors-settings-field">
                    <label for="settings-specialty">Primary specialty</label>
                    <div class="doctors-settings-control">
                      <select id="settings-specialty" v-model="profile.primary_specialty_code" :disabled="authStore.isLoading">
                        <option value="" disabled>Select specialty…</option>
                        <option v-for="specialty in DOCTOR_SPECIALTIES" :key="specialty" :value="specialty">{{ specialty }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="doctors-settings-field">
                    <label for="settings-country">Country of practice</label>
                    <div class="doctors-settings-control">
                      <select id="settings-country" v-model="profile.country_code" :disabled="authStore.isLoading">
                        <option v-for="country in DOCTOR_COUNTRIES" :key="country.code" :value="country.code">{{ country.name }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="doctors-settings-field">
                    <label for="settings-years">Years in practice</label>
                    <div class="doctors-settings-control">
                      <select id="settings-years" v-model="profile.years_in_practice_bucket" :disabled="authStore.isLoading">
                        <option v-for="value in DOCTOR_YEARS_IN_PRACTICE" :key="value" :value="value">{{ DOCTOR_YEARS_LABELS[value] }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="doctors-settings-field">
                    <label for="settings-practice">Practice setting</label>
                    <div class="doctors-settings-control">
                      <select id="settings-practice" v-model="profile.practice_setting" :disabled="authStore.isLoading">
                        <option value="" disabled>Select your setting…</option>
                        <option v-for="setting in DOCTOR_PRACTICE_SETTINGS" :key="setting" :value="setting">{{ setting }}</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div class="doctors-settings-save-bar">
                  <button
                    type="button"
                    class="doctors-settings-cancel"
                    :disabled="!isDirty || authStore.isLoading"
                    @click="handleCancel"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    class="doctors-settings-save"
                    :class="{ 'is-busy': authStore.isLoading }"
                    :disabled="!isDirty || authStore.isLoading"
                  >
                    <DoctorsSpinner v-if="authStore.isLoading" :size="16" />
                    {{ authStore.isLoading ? 'Saving…' : 'Save changes' }}
                  </button>
                </div>
              </section>
            </form>

            <section id="appearance" class="doctors-settings-section" aria-labelledby="appearance-heading">
              <div class="doctors-settings-section-heading">
                <h2 id="appearance-heading">Appearance</h2>
                <p>System follows your device. Choose Light or Dark to fix it for this browser.</p>
              </div>
              <div class="doctors-settings-appearance" role="radiogroup" aria-label="Appearance">
                <button
                  v-for="option in APPEARANCE_OPTIONS"
                  :key="option.value"
                  type="button"
                  role="radio"
                  class="doctors-settings-appearance-option"
                  :class="{ 'is-selected': appearance === option.value }"
                  :aria-checked="appearance === option.value"
                  @click="chooseAppearance(option.value)"
                >
                  {{ option.label }}
                </button>
              </div>
            </section>

            <section id="subscription" class="doctors-settings-section" aria-labelledby="subscription-heading">
              <div class="doctors-settings-section-heading">
                <h2 id="subscription-heading">Subscription</h2>
                <p>Your access is managed by the organisation or access code that provided it.</p>
              </div>
              <div v-if="authStore.accessGrant" class="doctors-access-card">
                <div class="doctors-access-card-title">
                  <div>
                    <span class="doctors-access-card-label">Current access</span>
                    <strong>{{ accessType }}</strong>
                    <p v-if="authStore.accessGrant.sponsor_name" class="doctors-access-card-sponsor">
                      {{ authStore.accessGrant.sponsor_name }}
                    </p>
                  </div>
                  <span class="doctors-access-status">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M8 12l3 3 5-6" />
                    </svg>
                    {{ accessStatus }}
                  </span>
                </div>
                <dl>
                  <div>
                    <dt>Status</dt>
                    <dd>{{ accessStatus }}</dd>
                  </div>
                  <div>
                    <dt>Expiry</dt>
                    <dd>
                      {{ formattedExpiry }}
                      <span v-if="daysRemaining !== null" class="doctors-access-remaining">
                        · {{ daysRemaining }} {{ daysRemaining === 1 ? 'day' : 'days' }} left
                      </span>
                    </dd>
                  </div>
                </dl>
                <p class="doctors-access-card-note">
                  To extend or change your access, please <a href="mailto:support@medsyn.com">contact support</a>.
                </p>
              </div>
              <div v-else class="doctors-access-empty">
                <strong>No active access</strong>
                <p>Enter an access code to start asking questions. Contact support if you believe your account should have access.</p>
                <RouterLink class="doctors-access-empty-action" to="/coupon">Enter an access code</RouterLink>
              </div>
            </section>

            <section id="legal" class="doctors-settings-section" aria-labelledby="legal-heading">
              <div class="doctors-settings-section-heading">
                <h2 id="legal-heading">Legal and about</h2>
                <p>Policies and support for MedSyn.</p>
              </div>
              <div class="doctors-settings-links">
                <RouterLink class="doctors-settings-link" :to="CLINICAL_DISCLAIMER_PATH" target="_blank" rel="noopener">
                  <span>Clinical disclaimer</span>
                  <DoctorsIcon name="arrow-right" :size="14" />
                </RouterLink>
                <RouterLink class="doctors-settings-link" :to="TERMS_AND_CONDITIONS_PATH" target="_blank" rel="noopener">
                  <span>Terms of use</span>
                  <DoctorsIcon name="arrow-right" :size="14" />
                </RouterLink>
                <RouterLink class="doctors-settings-link" :to="PRIVACY_POLICY_PATH" target="_blank" rel="noopener">
                  <span>Privacy policy</span>
                  <DoctorsIcon name="arrow-right" :size="14" />
                </RouterLink>
                <a class="doctors-settings-link" href="mailto:support@medsyn.com">
                  <span>Contact support</span>
                  <span class="doctors-settings-link-value">support@medsyn.com</span>
                </a>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  </DoctorsSidebarShell>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-settings-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  background-color: var(--bg-secondary);
  @include m.on-grey-surface;
}

.doctors-settings-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 16px;
  padding: 16px 40px;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);

  h1 {
    margin: 0;
    color: var(--text-primary);
    font-weight: 600;
    letter-spacing: -0.025em;
    @include m.text-xl;
  }

  p {
    margin: 2px 0 0;
    color: var(--text-tertiary);
    @include m.text-sm;
  }
}

.doctors-settings-back {
  flex-shrink: 0;
  @include m.button-icon(36px);
  border: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);

  &:hover:not(:disabled) {
    border-color: var(--border-primary);
    background-color: var(--bg-secondary);
  }
}

.doctors-settings-header-copy {
  min-width: 0;
}

.doctors-settings-scroll {
  flex: 1;
  min-height: 0;
  padding: 32px 40px 80px;
  overflow-y: auto;
}

.doctors-settings-layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 32px;
  max-width: 960px;
  margin: 0 auto;
}

.doctors-settings-nav {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-self: start;

  a {
    padding: 8px 12px;
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    color: var(--text-tertiary);
    font-weight: 500;
    text-decoration: none;
    transition: background-color 0.15s ease, color 0.15s ease;
    @include m.text-sm;

    &:hover {
      background-color: var(--bg-tertiary);
      color: var(--text-primary);
    }

    &:first-child {
      border-color: var(--border-secondary);
      background-color: var(--bg-primary);
      color: var(--text-primary);
      font-weight: 600;
      box-shadow: var(--shadow-xs);
    }
  }
}

.doctors-settings-content,
.doctors-settings-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.doctors-settings-section {
  padding: 24px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xs);
  scroll-margin-top: 1.5rem;
}

.doctors-settings-section-heading {
  margin-bottom: 4px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border-tertiary);

  h2 {
    margin: 0;
    color: var(--text-primary);
    font-weight: 600;
    @include m.text-md;
  }

  p {
    margin: 2px 0 0;
    color: var(--text-tertiary);
    @include m.text-sm;
  }
}

.doctors-settings-alert {
  margin-top: 16px;
}

.doctors-settings-field {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  padding: 16px 0;
  border-bottom: 1px solid var(--border-tertiary);

  &:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  label {
    display: block;
    padding-top: 10px;
    color: var(--text-secondary);
    font-weight: 600;
    @include m.text-sm;
  }
}

.doctors-settings-label {
  label {
    padding-top: 2px;
  }

  p {
    margin: 4px 0 0;
    color: var(--text-tertiary);
    @include m.text-xs;
  }
}

.doctors-settings-control {
  min-width: 0;

  input,
  select {
    @include m.field-input(40px);
  }

  select {
    padding-right: 40px;
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23637589' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 16px center;
    cursor: pointer;
  }
}

.doctors-settings-save-bar {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid var(--border-tertiary);
}

.doctors-settings-cancel {
  @include m.button-secondary;
}

.doctors-settings-save {
  @include m.button-primary;
}

.doctors-settings-appearance {
  display: inline-flex;
  gap: 2px;
  margin-top: 20px;
  padding: 2px;
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
}

.doctors-settings-appearance-option {
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius-sm);
  background-color: transparent;
  color: var(--text-tertiary);
  font-weight: 500;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    color: var(--text-primary);
  }

  &.is-selected {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
    font-weight: 600;
  }
}

.doctors-access-card {
  margin-top: 20px;
  padding: 20px;
  border: 1px solid color-mix(in srgb, var(--fg-warning-primary) 35%, transparent);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-safety);
}

.doctors-access-card-title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;

  strong {
    display: block;
    color: var(--text-warning-primary);
    font-weight: 600;
    overflow-wrap: anywhere;
    @include m.text-xl;
  }
}

.doctors-access-card-label {
  display: block;
  color: var(--text-warning-primary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-access-card-sponsor {
  margin: 2px 0 0;
  color: var(--text-warning-primary);
  @include m.text-sm;
}

.doctors-access-status {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border: 1px solid var(--border-accent-subtle);
  border-radius: var(--radius-full);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-access-card dl {
  margin: 16px 0 0;
  padding: 12px 0;
  border-top: 1px solid color-mix(in srgb, var(--fg-warning-primary) 25%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--fg-warning-primary) 25%, transparent);

  div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
    padding: 4px 0;
  }

  dt {
    color: var(--text-secondary);
    font-weight: 400;
    @include m.text-sm;
  }

  dd {
    margin: 0;
    color: var(--text-primary);
    font-weight: 600;
    text-align: right;
    @include m.text-sm;
  }
}

.doctors-access-remaining {
  color: var(--text-secondary);
  font-weight: 500;
}

.doctors-access-card-note {
  margin: 12px 0 0;
  color: var(--text-secondary);
  @include m.text-xs;

  a {
    color: var(--text-primary);
    font-weight: 600;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
}

.doctors-access-empty {
  margin-top: 20px;
  padding: 24px;
  border: 1px dashed var(--border-primary);
  border-radius: var(--sheet-radius);
  text-align: center;

  strong {
    display: block;
    color: var(--text-primary);
    font-weight: 600;
    @include m.text-md;
  }

  p {
    max-width: 380px;
    margin: 4px auto 0;
    color: var(--text-tertiary);
    @include m.text-sm;
  }
}

.doctors-access-empty-action {
  margin-top: 20px;
  @include m.button-primary;
}

.doctors-settings-links {
  margin-top: 4px;
}

.doctors-settings-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-tertiary);
  color: var(--text-primary);
  font-weight: 600;
  text-decoration: none;
  @include m.text-sm;

  &:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  &:hover span:first-child {
    text-decoration: underline;
  }

  svg {
    color: var(--text-tertiary);
  }
}

.doctors-settings-link-value {
  color: var(--text-tertiary);
  font-weight: 400;
}

@media (max-width: 900px) {
  .doctors-settings-layout {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .doctors-settings-nav {
    position: static;
    flex-direction: row;
    gap: 4px;
    overflow-x: auto;

    a {
      white-space: nowrap;
    }
  }
}

@media (max-width: 767px) {
  .doctors-settings-page {
    height: calc(100dvh - 52px);
  }

  .doctors-settings-header {
    display: none;
  }

  .doctors-settings-scroll {
    padding: 20px 16px 80px;
  }

  .doctors-settings-section {
    padding: 20px 16px;
    scroll-margin-top: 4.75rem;
  }

  .doctors-settings-field {
    grid-template-columns: 1fr;
    gap: 6px;

    label {
      padding-top: 0;
    }
  }

  .doctors-settings-save-bar {
    flex-direction: column-reverse;
  }
}
</style>
