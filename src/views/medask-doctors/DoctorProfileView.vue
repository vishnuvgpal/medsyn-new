<script setup lang="ts">
import { reactive } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'
import DoctorsStepper from '@/components/medask-doctors/shared/DoctorsStepper.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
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

async function handleSaveAndContinue(): Promise<void> {
  await authStore.saveProfile({
    profile: {
      ...profile,
      full_name: profile.full_name.trim(),
      phone_number: profile.phone_number?.trim(),
      medical_registration_number: profile.medical_registration_number?.trim(),
    },
  })
  await router.push('/coupon')
}

async function handleSaveAndExit(): Promise<void> {
  await authStore.saveProfile({
    profile: {
      ...profile,
      full_name: profile.full_name.trim(),
      phone_number: profile.phone_number?.trim(),
      medical_registration_number: profile.medical_registration_number?.trim(),
    },
  })
  await router.push({ name: 'doctors-chat-empty' })
}
</script>

<template>
  <DoctorsCenteredFlowLayout step-info="Step 1 of 3">
    <template #header-action>
      <button type="button" class="doctors-profile-save-exit" @click="handleSaveAndExit">Save &amp; exit</button>
    </template>

    <div class="doctors-profile-card">
      <DoctorsStepper
        :steps="[
          { label: 'Your profile', state: 'active' },
          { label: 'Access', state: 'pending' },
          { label: 'Start', state: 'pending' },
        ]"
      />

      <h1 class="doctors-profile-title">Tell us about your practice</h1>
      <p class="doctors-profile-copy">
        This helps MedAsk prioritise the right clinical guidelines and tailor answers to your specialty and region. You can update these later in your settings.
      </p>

      <form class="doctors-profile-form" @submit.prevent="handleSaveAndContinue">
        <label class="doctors-profile-label" for="doctor-profile-name">Full name</label>
        <input id="doctor-profile-name" v-model="profile.full_name" class="doctors-profile-input" type="text" placeholder="Dr. Priya Sharma" required />

        <div class="doctors-profile-grid">
          <div>
            <label class="doctors-profile-label" for="doctor-profile-country">Country of practice</label>
            <select id="doctor-profile-country" v-model="profile.country_code" class="doctors-profile-input" required>
              <option v-for="country in DOCTOR_COUNTRIES" :key="country.code" :value="country.code">{{ country.name }}</option>
            </select>
          </div>
          <div>
            <label class="doctors-profile-label" for="doctor-profile-specialty">Primary specialty</label>
            <select id="doctor-profile-specialty" v-model="profile.primary_specialty_code" class="doctors-profile-input" required>
              <option value="" disabled>Select specialty…</option>
              <option v-for="specialty in DOCTOR_SPECIALTIES" :key="specialty" :value="specialty">{{ specialty }}</option>
            </select>
          </div>
        </div>

        <label class="doctors-profile-label" for="doctor-profile-phone">Phone number</label>
        <input
          id="doctor-profile-phone"
          v-model="profile.phone_number"
          class="doctors-profile-input"
          type="tel"
          placeholder="+91 98765 43210"
          autocomplete="tel"
          required
        />
        <div class="doctors-profile-help">We&apos;ll only use this to reach you if your sponsor or our clinical team needs to follow up. Not visible to other doctors.</div>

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

        <label class="doctors-profile-label" for="doctor-profile-setting">Primary practice setting</label>
        <select id="doctor-profile-setting" v-model="profile.practice_setting" class="doctors-profile-input" required>
          <option value="" disabled>Select your setting…</option>
          <option v-for="setting in DOCTOR_PRACTICE_SETTINGS" :key="setting" :value="setting">{{ setting }}</option>
        </select>

        <label class="doctors-profile-label" for="doctor-profile-registration">
          Medical registration number <span class="doctors-profile-optional">· Optional</span>
        </label>
        <input
          id="doctor-profile-registration"
          v-model="profile.medical_registration_number"
          class="doctors-profile-input"
          type="text"
          placeholder="e.g. MH-2019-00456 (MCI / state medical council)"
        />
        <div class="doctors-profile-help">Optional today. Adding it now makes future verification instant when we enable DigiLocker and medical-council lookups.</div>

        <div class="doctors-profile-actions">
          <button type="button" class="doctors-profile-back" @click="router.back()">
            <DoctorsIcon name="chevron-left" :size="14" />
            <span>Back</span>
          </button>
          <button type="submit" class="doctors-profile-submit">Continue <DoctorsIcon name="arrow-right" :size="16" /></button>
        </div>
      </form>
    </div>
  </DoctorsCenteredFlowLayout>
</template>

<style scoped lang="scss">
.doctors-profile-save-exit {
  border: 0;
  background-color: transparent;
  color: var(--medask-blue-action);
  font-size: 0.875rem;
  font-weight: 600;
}

.doctors-profile-card {
  width: min(45rem, 100%);
  padding: 1.5rem 1.5rem 2rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 1rem;
  background-color: #fff;
  box-shadow: 0 16px 40px rgba(13, 22, 38, 0.08);
}

.doctors-profile-title {
  margin: 0 0 0.5rem;
  font-size: 1.625rem;
  line-height: 1.22;
  letter-spacing: -0.02em;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-profile-copy,
.doctors-profile-help {
  color: var(--medask-ink-500);
}

.doctors-profile-copy {
  margin: 0 0 1.5rem;
  font-size: 0.90625rem;
  line-height: 1.5;
}

.doctors-profile-form {
  display: flex;
  flex-direction: column;
}

.doctors-profile-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.doctors-profile-label {
  display: block;
  margin: 0 0 0.5rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--medask-ink-700);
}

.doctors-profile-input {
  width: 100%;
  height: 3rem;
  margin-bottom: 1rem;
  padding: 0 1rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  font-size: 0.9375rem;
  color: var(--medask-ink-900);
}

.doctors-profile-help {
  margin: -0.25rem 0 1rem;
  font-size: 0.75rem;
  line-height: 1.5;
}

.doctors-profile-years-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
  margin-bottom: 1rem;
}

.doctors-profile-year-button {
  flex: 1;
  min-width: 7.5rem;
  padding: 0.875rem 1rem;
  border: 1.5px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  background-color: #fff;
  color: var(--medask-ink-700);
  font-size: 0.875rem;
  font-weight: 500;

  &.is-selected {
    border-color: var(--medask-blue-action);
    background-color: #f5f9ff;
    color: var(--medask-navy-800);
    font-weight: 600;
  }
}

.doctors-profile-optional {
  color: var(--medask-ink-400);
  font-weight: 500;
}

.doctors-profile-actions {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1rem;
}

.doctors-profile-back,
.doctors-profile-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 3rem;
  padding: 0 1.25rem;
  border-radius: 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
}

.doctors-profile-back {
  border: 0;
  background-color: transparent;
  color: var(--medask-ink-700);
}

.doctors-profile-submit {
  border: 0;
  background-color: var(--medask-blue-action);
  color: #fff;
}

@media (max-width: 767px) {
  .doctors-profile-grid {
    grid-template-columns: 1fr;
  }

  .doctors-profile-actions {
    flex-direction: column-reverse;
  }
}
</style>
