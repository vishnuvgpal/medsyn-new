<script setup lang="ts">
import { reactive, ref } from 'vue'

import DoctorsPatientDialog from '@/components/medask-doctors/patients/DoctorsPatientDialog.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFieldError from '@/components/medask-doctors/shared/DoctorsFieldError.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import {
  DOCTORS_PATIENT_AGE_MESSAGE,
  DOCTORS_PATIENT_NAME_MESSAGE,
  isValidPatientAge,
  patientToForm,
} from '@/lib/doctorsPatientForm'
import { DOCTORS_PATIENT_SEX_LABELS } from '@/types/medaskDoctorsPatients'
import type { DoctorsPatient, DoctorsPatientForm, DoctorsPatientSex } from '@/types/medaskDoctorsPatients'

const SEX_OPTIONS: readonly DoctorsPatientSex[] = ['M', 'F', 'O']

const props = defineProps<{
  patient: DoctorsPatient
  isSaving: boolean
  /** Shown at the top of the form when the last save did not go through. */
  errorMessage?: string
}>()

const emit = defineEmits<{
  close: []
  save: [form: DoctorsPatientForm]
  delete: []
}>()

const form = reactive<DoctorsPatientForm>(patientToForm(props.patient))
// A number box holds a number, or '' while it is empty.
const ageInput = ref<number | ''>(props.patient.age)
const newCondition = ref<string>('')
const fieldErrors = reactive<{ name: string; age: string }>({ name: '', age: '' })

function addCondition(): void {
  const condition: string = newCondition.value.trim()
  if (condition !== '' && !form.conditions.includes(condition)) {
    form.conditions = [...form.conditions, condition]
  }
  newCondition.value = ''
}

function removeCondition(condition: string): void {
  form.conditions = form.conditions.filter((item: string): boolean => item !== condition)
}

function handleSave(): void {
  // A condition typed but not yet added with Enter is kept.
  addCondition()
  fieldErrors.name = form.name.trim() === '' ? DOCTORS_PATIENT_NAME_MESSAGE : ''
  fieldErrors.age = isValidPatientAge(ageInput.value) ? '' : DOCTORS_PATIENT_AGE_MESSAGE
  if (fieldErrors.name || fieldErrors.age) {
    return
  }
  emit('save', { ...form, age: Number(ageInput.value), conditions: [...form.conditions] })
}
</script>

<template>
  <DoctorsPatientDialog title="Edit patient" @close="emit('close')">
    <div class="doctors-patient-form">
      <DoctorsAlert v-if="props.errorMessage" tone="error" :title="props.errorMessage" />
      <div>
        <label class="doctors-patient-field-label" for="edit-patient-name">Full name</label>
        <input
          id="edit-patient-name"
          v-model="form.name"
          class="doctors-patient-field-input"
          type="text"
          autocomplete="off"
          :aria-invalid="fieldErrors.name !== ''"
          @input="fieldErrors.name = ''"
        />
        <DoctorsFieldError v-if="fieldErrors.name">{{ fieldErrors.name }}</DoctorsFieldError>
      </div>
      <div class="doctors-patient-field-row">
        <div>
          <label class="doctors-patient-field-label" for="edit-patient-age">Age</label>
          <input
            id="edit-patient-age"
            v-model="ageInput"
            class="doctors-patient-field-input"
            type="number"
            min="0"
            max="120"
            :aria-invalid="fieldErrors.age !== ''"
            @input="fieldErrors.age = ''"
          />
          <DoctorsFieldError v-if="fieldErrors.age">{{ fieldErrors.age }}</DoctorsFieldError>
        </div>
        <div>
          <label class="doctors-patient-field-label" for="edit-patient-sex">Sex</label>
          <select id="edit-patient-sex" v-model="form.sex" class="doctors-patient-field-input">
            <option v-for="option in SEX_OPTIONS" :key="option" :value="option">
              {{ DOCTORS_PATIENT_SEX_LABELS[option] }}
            </option>
          </select>
        </div>
      </div>
      <div>
        <label class="doctors-patient-field-label" for="edit-patient-mrn">MRN</label>
        <input id="edit-patient-mrn" v-model="form.mrn" class="doctors-patient-field-input" type="text" autocomplete="off" />
      </div>
      <div>
        <label class="doctors-patient-field-label" for="edit-patient-condition">Conditions</label>
        <div v-if="form.conditions.length > 0" class="doctors-patient-edit-chips">
          <span v-for="condition in form.conditions" :key="condition" class="doctors-patient-edit-chip">
            {{ condition }}
            <button type="button" :aria-label="`Remove ${condition}`" @click="removeCondition(condition)">
              <DoctorsIcon name="close" :size="10" />
            </button>
          </span>
        </div>
        <input
          id="edit-patient-condition"
          v-model="newCondition"
          class="doctors-patient-field-input"
          type="text"
          placeholder="Add condition"
          autocomplete="off"
          @keydown.enter.prevent="addCondition"
        />
      </div>
      <div>
        <label class="doctors-patient-field-label" for="edit-patient-notes">Important notes</label>
        <textarea id="edit-patient-notes" v-model="form.importantNotes" class="doctors-patient-field-textarea" rows="4" />
      </div>
      <div class="doctors-patient-edit-delete">
        <button type="button" @click="emit('delete')">Delete patient</button>
      </div>
    </div>

    <template #footer>
      <button type="button" class="doctors-patient-edit-cancel" @click="emit('close')">Cancel</button>
      <button type="button" class="doctors-patient-edit-save" :class="{ 'is-busy': props.isSaving }" :disabled="props.isSaving" @click="handleSave">
        {{ props.isSaving ? 'Saving…' : 'Save changes' }}
      </button>
    </template>
  </DoctorsPatientDialog>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;
@use '@/assets/css/doctors-patient-form' as form;

@include form.styles;

.doctors-patient-edit-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.doctors-patient-edit-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px 4px 10px;
  border-radius: var(--radius-2xl);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-xs;

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-full);
    background: transparent;
    color: inherit;

    &:hover {
      background-color: var(--bg-primary);
    }
  }
}

.doctors-patient-edit-delete {
  padding-top: 16px;
  border-top: 1px solid var(--border-secondary);

  button {
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--text-error-primary);
    font-weight: 600;
    @include m.text-sm;

    &:hover {
      text-decoration: underline;
    }
  }
}

.doctors-patient-edit-cancel {
  @include m.button-secondary(true);
}

.doctors-patient-edit-save {
  @include m.button-primary(true);
}
</style>
