<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { isOfflineError } from '@/lib/doctorsFormValidation'
import {
  DOCTORS_PATIENT_AGE_MESSAGE,
  DOCTORS_PATIENT_NAME_MESSAGE,
  isValidPatientAge,
  splitConditions,
} from '@/lib/doctorsPatientForm'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import { DOCTORS_PATIENT_SEX_LABELS } from '@/types/medaskDoctorsPatients'
import type { DoctorsPatient, DoctorsPatientForm, DoctorsPatientSex } from '@/types/medaskDoctorsPatients'

const SEX_OPTIONS: readonly DoctorsPatientSex[] = ['M', 'F', 'O']

const patientsStore = useMedaskDoctorsPatientsStore()
const uiStore = useMedaskDoctorsUiStore()
const router = useRouter()

const form = reactive<Omit<DoctorsPatientForm, 'age' | 'conditions'>>({
  name: '',
  sex: 'M',
  mrn: '',
  importantNotes: '',
})
// A number box holds a number, or '' while it is empty.
const ageInput = ref<number | ''>('')
// Typed as one comma-separated line, sent as a list.
const conditionsText = ref<string>('')
const fieldErrors = reactive<{ name: string; age: string }>({ name: '', age: '' })
const saveError = ref<string>('')
const isSaving = ref<boolean>(false)

const fieldErrorCount = computed<number>(
  (): number => [fieldErrors.name, fieldErrors.age].filter((message: string): boolean => message !== '').length,
)

function validate(): boolean {
  fieldErrors.name = form.name.trim() === '' ? DOCTORS_PATIENT_NAME_MESSAGE : ''
  fieldErrors.age = isValidPatientAge(ageInput.value) ? '' : DOCTORS_PATIENT_AGE_MESSAGE
  return fieldErrorCount.value === 0
}

async function handleSubmit(): Promise<void> {
  saveError.value = ''
  if (!validate()) {
    return
  }
  isSaving.value = true
  try {
    const created: DoctorsPatient = await patientsStore.createPatient({
      form: { ...form, age: Number(ageInput.value), conditions: splitConditions(conditionsText.value) },
    })
    uiStore.showToast({ message: 'Patient created' })
    await router.push(`/patients/${created.id}`)
  } catch (error: unknown) {
    saveError.value = isOfflineError(error)
      ? 'You are offline. Check your connection and try again.'
      : 'The patient could not be created. Try again.'
  } finally {
    isSaving.value = false
  }
}

async function leave(): Promise<void> {
  await router.push('/patients')
}
</script>

<template>
  <div class="doctors-patient-new">
    <header class="doctors-patient-new-bar">
      <button type="button" class="doctors-patient-new-back" @click="leave">
        <DoctorsIcon name="chevron-left" :size="16" />
        <span class="doctors-patient-new-back-long">Back to patients</span>
        <span class="doctors-patient-new-back-short">Back</span>
      </button>
      <DoctorsLogo :height="30" />
      <button type="button" class="doctors-patient-new-close" aria-label="Close" @click="leave">
        <DoctorsIcon name="close" :size="15" />
      </button>
    </header>

    <div class="doctors-patient-new-body">
      <form class="doctors-patient-new-card" novalidate @submit.prevent="handleSubmit">
        <div class="doctors-patient-new-eyebrow">New patient</div>
        <h1 class="doctors-patient-new-title">Create a patient record</h1>
        <p class="doctors-patient-new-copy">
          Organise all conversations, reports and visit notes around this person. You can update these details any time.
        </p>

        <DoctorsAlert v-if="fieldErrorCount > 1" class="doctors-patient-new-alert" tone="error" title="Two details need attention">
          Check the fields marked below.
        </DoctorsAlert>
        <DoctorsAlert v-if="saveError" class="doctors-patient-new-alert" tone="error" :title="saveError" />

        <fieldset class="doctors-patient-new-fields" :disabled="isSaving">
          <div class="doctors-patient-form">
            <div>
              <label class="doctors-patient-field-label" for="patient-name">Full name</label>
              <input
                id="patient-name"
                v-model="form.name"
                class="doctors-patient-field-input"
                type="text"
                placeholder="e.g. Ravi Kumar"
                autocomplete="off"
                :aria-invalid="fieldErrors.name !== ''"
                @input="fieldErrors.name = ''"
              />
              <DoctorsFieldError v-if="fieldErrors.name">{{ fieldErrors.name }}</DoctorsFieldError>
            </div>

            <div class="doctors-patient-field-row">
              <div>
                <label class="doctors-patient-field-label" for="patient-age">Age</label>
                <input
                  id="patient-age"
                  v-model="ageInput"
                  class="doctors-patient-field-input"
                  type="number"
                  min="0"
                  max="120"
                  placeholder="58"
                  :aria-invalid="fieldErrors.age !== ''"
                  @input="fieldErrors.age = ''"
                />
                <DoctorsFieldError v-if="fieldErrors.age">{{ fieldErrors.age }}</DoctorsFieldError>
              </div>
              <div>
                <span id="patient-sex-label" class="doctors-patient-field-label">Sex</span>
                <div class="doctors-patient-new-sex" role="radiogroup" aria-labelledby="patient-sex-label">
                  <label v-for="option in SEX_OPTIONS" :key="option" class="doctors-patient-new-sex-option">
                    <input v-model="form.sex" type="radio" name="patient-sex" :value="option" />
                    <span>{{ DOCTORS_PATIENT_SEX_LABELS[option] }}</span>
                  </label>
                </div>
              </div>
            </div>

            <div>
              <label class="doctors-patient-field-label" for="patient-mrn">Medical record number</label>
              <input
                id="patient-mrn"
                v-model="form.mrn"
                class="doctors-patient-field-input"
                type="text"
                placeholder="e.g. 10442"
                autocomplete="off"
              />
              <p class="doctors-patient-field-help">Your hospital's MRN, or any reference number.</p>
            </div>
          </div>

          <div class="doctors-patient-new-rule" />

          <div class="doctors-patient-form">
            <div>
              <label class="doctors-patient-field-label" for="patient-conditions">Primary medical conditions</label>
              <input
                id="patient-conditions"
                v-model="conditionsText"
                class="doctors-patient-field-input"
                type="text"
                placeholder="e.g. Type 2 Diabetes, Hypertension, CKD Stage 3"
                autocomplete="off"
              />
              <p class="doctors-patient-field-help">
                Comma-separated. These appear at the top of the patient record and are automatically considered for every conversation.
              </p>
            </div>
            <div>
              <label class="doctors-patient-field-label" for="patient-notes">Important notes</label>
              <textarea
                id="patient-notes"
                v-model="form.importantNotes"
                class="doctors-patient-field-textarea doctors-patient-new-notes"
                placeholder="Anything relevant that should carry over: allergies, family history, long-term medication, previous surgeries, social context…"
              />
              <p class="doctors-patient-field-help">
                These notes will be automatically retrieved as context whenever you chat about this patient, alongside their reports and visit notes.
              </p>
            </div>
          </div>
        </fieldset>

        <div class="doctors-patient-new-actions">
          <button type="button" class="doctors-patient-new-cancel" @click="leave">Cancel</button>
          <button type="submit" class="doctors-patient-new-submit" :class="{ 'is-busy': isSaving }" :disabled="isSaving">
            <template v-if="isSaving">
              <DoctorsSpinner :size="16" />
              Creating…
            </template>
            <template v-else>
              Create patient
              <DoctorsIcon name="arrow-right" :size="14" />
            </template>
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;
@use '@/assets/css/doctors-patient-form' as form;

@include form.styles;

.doctors-patient-new {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  background-color: var(--bg-secondary);
  @include m.on-grey-surface;
}

.doctors-patient-new-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 40px;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-patient-new-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-tertiary);
  font-weight: 600;
  transition: color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    color: var(--text-primary);
  }
}

.doctors-patient-new-back-short {
  display: none;
}

.doctors-patient-new-close {
  @include m.button-icon(36px);
  border: 1px solid var(--border-secondary);
}

.doctors-patient-new-body {
  display: flex;
  flex: 1;
  justify-content: center;
  padding: 40px 24px 80px;
}

.doctors-patient-new-card {
  width: 100%;
  max-width: 640px;
  height: fit-content;
  padding: 36px 40px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--card-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-sm);
}

.doctors-patient-new-eyebrow {
  margin-bottom: 12px;
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-patient-new-title {
  margin: 0 0 8px;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.025em;
  @include m.display-xs;
}

.doctors-patient-new-copy {
  margin: 0 0 28px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-patient-new-alert {
  margin-bottom: 24px;
}

.doctors-patient-new-fields {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.doctors-patient-new-sex {
  display: flex;
  gap: 8px;
}

.doctors-patient-new-sex-option {
  flex: 1;
  margin: 0;

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  span {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 44px;
    border: 1.5px solid var(--border-secondary);
    border-radius: var(--radius-xl);
    color: var(--text-secondary);
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
    @include m.text-sm;

    &:hover {
      border-color: var(--border-primary);
    }
  }

  input:checked + span {
    border-color: var(--button-primary-bg);
    background-color: var(--bg-secondary);
    color: var(--text-primary);
  }

  input:focus-visible + span {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  input:disabled + span {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.doctors-patient-new-rule {
  height: 1px;
  margin: 24px -40px 28px;
  background-color: var(--bg-quaternary);
}

.doctors-patient-new-notes {
  min-height: 100px;
}

// This page uses the taller field, as the sign-in forms do.
.doctors-patient-new-card .doctors-patient-field-input {
  height: 44px;
  padding: 0 14px;
}

.doctors-patient-new-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid var(--border-secondary);
}

.doctors-patient-new-cancel {
  @include m.button-base(var(--button-height-lg), 16px);
  border: 0;
  background-color: transparent;
  color: var(--text-secondary);
  @include m.text-md;

  &:hover {
    background-color: var(--bg-tertiary);
  }
}

.doctors-patient-new-submit {
  @include m.button-primary(true);
}

@include m.below-md {
  .doctors-patient-new-bar {
    padding: 12px 16px;
  }

  .doctors-patient-new-back-long {
    display: none;
  }

  .doctors-patient-new-back-short {
    display: inline;
  }

  .doctors-patient-new-body {
    padding: 24px 16px 80px;
  }

  .doctors-patient-new-card {
    padding: 28px 20px;
  }

  .doctors-patient-new-rule {
    margin-inline: -20px;
  }
}
</style>
