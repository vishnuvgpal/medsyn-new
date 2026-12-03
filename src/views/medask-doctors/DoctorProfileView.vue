<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'
import DoctorsStepper from '@/components/medask-doctors/shared/DoctorsStepper.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import {
  DOCTOR_COUNTRIES,
  DOCTOR_PRACTICE_SETTINGS,
  DOCTOR_SPECIALTIES,
  DOCTOR_YEARS_IN_PRACTICE,
  DOCTOR_YEARS_LABELS,
} from '@/lib/medaskDoctorsReferenceData'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import type { DoctorProfileForm } from '@/types/medaskDoctors'

const authStore = useMedaskDoctorsAuthStore()
const router = useRouter()

const profile = reactive<DoctorProfileForm>({
  full_name: authStore.doctor?.full_name ?? '',
  // `||` (not `??`) so the empty strings the backend bootstrap returns for an
  // unset doctor fall back to defaults — the country `<select>` is `required`
  // and has no empty option, so an empty value blocks form submission.
  country_code: authStore.doctor?.country_code || 'IN',
  primary_specialty_code: authStore.doctor?.primary_specialty_code ?? '',
  phone_number: authStore.doctor?.phone_number ?? '',
  years_in_practice_bucket: authStore.doctor?.years_in_practice_bucket || '2-5',
  practice_setting: authStore.doctor?.practice_setting ?? '',
  medical_registration_number: authStore.doctor?.medical_registration_number ?? '',
})

type ProfileField = 'full_name' | 'primary_specialty_code' | 'phone_number' | 'practice_setting'

const fieldErrors = reactive<Partial<Record<ProfileField, string>>>({})
const saveError = ref<string>('')
const errorCount = computed<number>((): number => Object.keys(fieldErrors).length)

function clearFieldError(field: ProfileField): void {
  delete fieldErrors[field]
}

/** Check the form before it goes to the server. Returns true when it can be saved. */
function validateProfile(): boolean {
  const fields: ProfileField[] = ['full_name', 'primary_specialty_code', 'phone_number', 'practice_setting']
  fields.forEach((field: ProfileField): void => clearFieldError(field))

  if (!profile.full_name.trim()) {
    fieldErrors.full_name = 'Enter your full name.'
  }
  if (!profile.primary_specialty_code) {
    fieldErrors.primary_specialty_code = 'Choose your primary specialty.'
  }
  const phone: string = profile.phone_number?.trim() ?? ''
  if (phone && phone.replace(/\D/g, '').length < 10) {
    fieldErrors.phone_number = 'Enter a full phone number with the country code, like +91 98765 43210.'
  }
  if (!profile.practice_setting) {
    fieldErrors.practice_setting = 'Choose where you mainly practise.'
  }
  return errorCount.value === 0
}

async function saveProfile(): Promise<boolean> {
  saveError.value = ''
  try {
    await authStore.saveProfile({
      profile: {
        ...profile,
        full_name: profile.full_name.trim(),
        phone_number: profile.phone_number?.trim(),
        medical_registration_number: profile.medical_registration_number?.trim(),
      },
    })
    return true
  } catch (error: unknown) {
    saveError.value = error instanceof Error ? error.message : 'Unable to save your profile right now.'
    return false
  }
}

async function handleSaveAndContinue(): Promise<void> {
  if (!validateProfile()) {
    return
  }
  if (await saveProfile()) {
    await router.push('/coupon')
  }
}

async function handleSaveAndExit(): Promise<void> {
  if (await saveProfile()) {
    await router.push({ name: 'doctors-chat-empty' })
  }
}
</script>

<template>
  <DoctorsCenteredFlowLayout step-info="Step 1 of 2">
    <template #header-action>
      <button type="button" class="doctors-profile-save-exit" @click="handleSaveAndExit">Save &amp; exit</button>
    </template>

    <div class="doctors-profile-card">
      <DoctorsStepper
        :steps="[
          { label: 'Your profile', state: 'active' },
          { label: 'Access', state: 'pending' },
        ]"
      />

      <h1 class="doctors-profile-title">Tell us about your practice</h1>
      <p class="doctors-profile-copy">
        This helps MedSyn prioritise the right clinical guidelines and tailor answers to your specialty and region. You can update these later in your settings.
      </p>

      <DoctorsAlert
        v-if="errorCount > 1"
        class="doctors-profile-alert"
        tone="error"
        title="A few details need attention"
      >
        Check the fields marked below.
      </DoctorsAlert>
      <DoctorsAlert v-else-if="saveError" class="doctors-profile-alert" tone="error">{{ saveError }}</DoctorsAlert>

      <form class="doctors-profile-form" novalidate @submit.prevent="handleSaveAndContinue">
        <fieldset class="doctors-profile-fieldset" :disabled="authStore.isLoading">
          <div class="doctors-profile-field">
            <label class="doctors-profile-label" for="doctor-profile-name">Full name</label>
            <input
              id="doctor-profile-name"
              v-model="profile.full_name"
              class="doctors-profile-input"
              type="text"
              placeholder="Dr. Priya Sharma"
              autocomplete="name"
              :aria-invalid="fieldErrors.full_name !== undefined"
              @input="clearFieldError('full_name')"
            />
            <DoctorsFieldError v-if="fieldErrors.full_name">{{ fieldErrors.full_name }}</DoctorsFieldError>
          </div>

          <div class="doctors-profile-grid">
            <div class="doctors-profile-field">
              <label class="doctors-profile-label" for="doctor-profile-country">Country of practice</label>
              <select id="doctor-profile-country" v-model="profile.country_code" class="doctors-profile-input">
                <option v-for="country in DOCTOR_COUNTRIES" :key="country.code" :value="country.code">{{ country.name }}</option>
              </select>
            </div>
            <div class="doctors-profile-field">
              <label class="doctors-profile-label" for="doctor-profile-specialty">Primary specialty</label>
              <select
                id="doctor-profile-specialty"
                v-model="profile.primary_specialty_code"
                class="doctors-profile-input"
                :aria-invalid="fieldErrors.primary_specialty_code !== undefined"
                @change="clearFieldError('primary_specialty_code')"
              >
                <option value="" disabled>Select specialty…</option>
                <option v-for="specialty in DOCTOR_SPECIALTIES" :key="specialty" :value="specialty">{{ specialty }}</option>
              </select>
              <DoctorsFieldError v-if="fieldErrors.primary_specialty_code">{{ fieldErrors.primary_specialty_code }}</DoctorsFieldError>
            </div>
          </div>

          <div class="doctors-profile-field">
            <label class="doctors-profile-label" for="doctor-profile-phone">
              Phone number <span class="doctors-profile-optional">· Optional</span>
            </label>
            <input
              id="doctor-profile-phone"
              v-model="profile.phone_number"
              class="doctors-profile-input"
              type="tel"
              placeholder="+91 98765 43210"
              autocomplete="tel"
              :aria-invalid="fieldErrors.phone_number !== undefined"
              @input="clearFieldError('phone_number')"
            />
            <DoctorsFieldError v-if="fieldErrors.phone_number">{{ fieldErrors.phone_number }}</DoctorsFieldError>
            <div v-else class="doctors-profile-help">Only used if your sponsor or our clinical team needs to reach you. Not visible to other doctors.</div>
          </div>

          <div class="doctors-profile-field">
            <label class="doctors-profile-label">Years in practice</label>
            <div class="doctors-profile-years-grid">
              <button
                v-for="value in DOCTOR_YEARS_IN_PRACTICE"
                :key="value"
                type="button"
                class="doctors-profile-year-button"
                :class="{ 'is-selected': profile.years_in_practice_bucket === value }"
                @click="profile.years_in_practice_bucket = value"
              >
                {{ DOCTOR_YEARS_LABELS[value] }}
              </button>
            </div>
          </div>

          <div class="doctors-profile-field">
            <label class="doctors-profile-label" for="doctor-profile-setting">Primary practice setting</label>
            <select
              id="doctor-profile-setting"
              v-model="profile.practice_setting"
              class="doctors-profile-input"
              :aria-invalid="fieldErrors.practice_setting !== undefined"
              @change="clearFieldError('practice_setting')"
            >
              <option value="" disabled>Select your setting…</option>
              <option v-for="setting in DOCTOR_PRACTICE_SETTINGS" :key="setting" :value="setting">{{ setting }}</option>
            </select>
            <DoctorsFieldError v-if="fieldErrors.practice_setting">{{ fieldErrors.practice_setting }}</DoctorsFieldError>
          </div>

          <div class="doctors-profile-field">
            <label class="doctors-profile-label" for="doctor-profile-registration">
              Medical registration number <span class="doctors-profile-optional">· Optional</span>
            </label>
            <input
              id="doctor-profile-registration"
              v-model="profile.medical_registration_number"
              class="doctors-profile-input"
              type="text"
              placeholder="e.g. MH-2019-00456 (MCI / state medical council)"
              autocomplete="off"
            />
            <div class="doctors-profile-help">Optional today. Adding it now makes future verification instant when we enable DigiLocker and medical-council lookups.</div>
          </div>
        </fieldset>

        <div class="doctors-profile-actions">
          <button
            type="submit"
            class="doctors-profile-submit"
            :class="{ 'is-busy': authStore.isLoading }"
            :disabled="authStore.isLoading"
          >
            <template v-if="authStore.isLoading">
              <DoctorsSpinner :size="16" />
              <span>Saving…</span>
            </template>
            <template v-else>
              <span>Continue</span>
              <DoctorsIcon name="arrow-right" :size="16" />
            </template>
          </button>
        </div>
      </form>
    </div>
  </DoctorsCenteredFlowLayout>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-profile-save-exit {
  padding: 0;
  border: 0;
  background: none;
  @include m.link;
}

.doctors-profile-card {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  padding: 48px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-md);
  @include m.fade-up;
}

.doctors-profile-title {
  margin: 0 0 8px;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.025em;
  @include m.display-xs;
}

.doctors-profile-copy {
  margin: 0 0 24px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-profile-alert {
  margin-bottom: 24px;
}

.doctors-profile-fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.doctors-profile-field {
  margin-bottom: 20px;
}

.doctors-profile-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 16px;
}

.doctors-profile-label {
  @include m.field-label;
}

.doctors-profile-optional {
  margin-left: 6px;
  color: var(--text-tertiary);
  font-weight: 500;
}

.doctors-profile-input {
  @include m.field-input(40px);
}

select.doctors-profile-input {
  padding-right: 40px;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23637589' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 16px center;
  cursor: pointer;
}

.doctors-profile-help {
  @include m.field-help;
}

.doctors-profile-years-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.doctors-profile-year-button {
  flex: 1;
  min-width: 120px;
  padding: 14px 16px;
  border: 1.5px solid var(--border-secondary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  font-weight: 500;
  text-align: center;
  white-space: nowrap;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  @include m.text-sm;

  &:hover {
    border-color: var(--border-primary);
  }

  &.is-selected {
    border-color: var(--button-primary-bg);
    background-color: var(--bg-secondary);
    color: var(--text-primary);
  }
}

.doctors-profile-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 32px;
}

.doctors-profile-submit {
  @include m.button-primary(true);
}

@include m.below-md {
  .doctors-profile-card {
    padding: 24px;
  }

  .doctors-profile-grid {
    grid-template-columns: 1fr;
  }

  .doctors-profile-year-button {
    flex: none;
    width: calc(50% - 6px);
    min-width: 0;
    padding: 12px;
  }

  .doctors-profile-actions {
    flex-direction: column-reverse;
  }
}
</style>
