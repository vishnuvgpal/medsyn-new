<script setup lang="ts">
import DoctorsPatientDialog from '@/components/medask-doctors/patients/DoctorsPatientDialog.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import type { DoctorsPatientVisit } from '@/types/medaskDoctorsPatients'

// One visit note, to read. It opens over a patient chat from the context
// panel, so the doctor stays in the conversation. Editing stays on the
// patient's record.
const props = defineProps<{
  visit: DoctorsPatientVisit
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <DoctorsPatientDialog :title="`Visit note · ${props.visit.dateLabel}`" @close="emit('close')">
    <div class="doctors-patient-note">
      <p class="doctors-patient-note-relative">{{ props.visit.relativeLabel }}</p>
      <div class="doctors-patient-note-text">{{ props.visit.notes }}</div>
      <div v-if="props.visit.plan" class="doctors-patient-note-plan"><strong>Plan:</strong> {{ props.visit.plan }}</div>
      <div v-if="props.visit.attachments.length > 0" class="doctors-patient-note-attachments">
        <span v-for="attachment in props.visit.attachments" :key="attachment">
          <DoctorsIcon name="paperclip" :size="11" />
          {{ attachment }}
        </span>
      </div>
    </div>
    <template #footer>
      <button type="button" class="doctors-patient-note-close" @click="emit('close')">Close</button>
    </template>
  </DoctorsPatientDialog>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-patient-note-relative {
  margin: 0 0 12px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-patient-note-text {
  color: var(--text-primary);
  white-space: pre-wrap;
  @include m.text-sm;
}

.doctors-patient-note-plan {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--border-tertiary);
  color: var(--text-secondary);
  white-space: pre-wrap;
  @include m.text-sm;

  strong {
    color: var(--text-primary);
    font-weight: 600;
  }
}

.doctors-patient-note-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: var(--radius-md);
    background-color: var(--bg-tertiary);
    color: var(--text-secondary);
    @include m.text-xs;
  }
}

.doctors-patient-note-close {
  @include m.button-secondary;
}
</style>
