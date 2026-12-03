<script setup lang="ts">
import { computed, reactive } from 'vue'

import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsPatientDialog from '@/components/medask-doctors/patients/DoctorsPatientDialog.vue'
import { todayForDateInput } from '@/lib/doctorsPatientForm'
import type { DoctorsPatientVisit, DoctorsPatientVisitForm } from '@/types/medaskDoctorsPatients'

// One form for both "Add visit note" and "Edit visit note".
const props = defineProps<{
  /** When set, the form edits this note instead of adding one. */
  visit?: DoctorsPatientVisit | null
  isSaving: boolean
  /** Shown at the top of the form when the last save did not go through. */
  errorMessage?: string
}>()

const emit = defineEmits<{
  close: []
  save: [form: DoctorsPatientVisitForm]
  delete: []
}>()

const form = reactive<DoctorsPatientVisitForm>({
  date: props.visit?.date || todayForDateInput(),
  notes: props.visit?.notes ?? '',
  plan: props.visit?.plan ?? '',
})

const isEditing = computed<boolean>((): boolean => Boolean(props.visit))
const canSave = computed<boolean>((): boolean => form.notes.trim() !== '' && !props.isSaving)

function handleSave(): void {
  if (!canSave.value) {
    return
  }
  emit('save', { date: form.date, notes: form.notes.trim(), plan: form.plan.trim() })
}
</script>

<template>
  <DoctorsPatientDialog :title="isEditing ? 'Edit visit note' : 'Add visit note'" @close="emit('close')">
    <div class="doctors-patient-form">
      <DoctorsAlert v-if="props.errorMessage" tone="error" :title="props.errorMessage" />
      <div>
        <label class="doctors-patient-field-label" for="visit-date">Date</label>
        <input id="visit-date" v-model="form.date" class="doctors-patient-field-input" type="date" />
      </div>
      <div>
        <label class="doctors-patient-field-label" for="visit-notes">Notes</label>
        <textarea
          id="visit-notes"
          v-model="form.notes"
          class="doctors-patient-field-textarea"
          rows="4"
          placeholder="What was discussed, examination findings, vitals, etc."
        />
      </div>
      <div>
        <label class="doctors-patient-field-label" for="visit-plan">Plan</label>
        <textarea
          id="visit-plan"
          v-model="form.plan"
          class="doctors-patient-field-textarea"
          rows="3"
          placeholder="e.g. Start empagliflozin 10mg OD. Recheck renal panel in 2 weeks."
        />
        <p class="doctors-patient-field-help">Optional. Medication changes, follow-up, investigations.</p>
      </div>
    </div>

    <template #footer>
      <button v-if="isEditing" type="button" class="doctors-patient-visit-delete" @click="emit('delete')">
        Delete note
      </button>
      <button type="button" class="doctors-patient-visit-cancel" @click="emit('close')">Cancel</button>
      <button
        type="button"
        class="doctors-patient-visit-save"
        :class="{ 'is-busy': props.isSaving }"
        :disabled="!canSave"
        @click="handleSave"
      >
        <template v-if="props.isSaving">Saving…</template>
        <template v-else>{{ isEditing ? 'Save changes' : 'Add visit note' }}</template>
      </button>
    </template>
  </DoctorsPatientDialog>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;
@use '@/assets/css/doctors-patient-form' as form;

@include form.styles;

.doctors-patient-visit-delete {
  height: var(--button-height-lg);
  margin-right: auto;
  padding: 0 8px;
  border: 0;
  background: transparent;
  color: var(--text-error-primary);
  font-weight: 600;
  @include m.text-md;

  &:hover {
    text-decoration: underline;
  }

  @media (max-width: 639px) {
    margin-right: 0;
  }
}

.doctors-patient-visit-cancel {
  @include m.button-secondary(true);
}

.doctors-patient-visit-save {
  @include m.button-primary(true);
}
</style>
