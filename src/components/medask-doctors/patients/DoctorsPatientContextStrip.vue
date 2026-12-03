<script setup lang="ts">
import type { DoctorsPatient } from '@/types/medaskDoctorsPatients'

// The band on top of the question box in a patient chat. It says whose
// details the answer will use, and opens the full list.
const props = defineProps<{
  patient: DoctorsPatient
}>()

const emit = defineEmits<{
  view: []
}>()
</script>

<template>
  <div class="doctors-patient-strip">
    <div class="doctors-patient-strip-avatar">{{ props.patient.initials }}</div>
    <div class="doctors-patient-strip-copy">
      <div class="doctors-patient-strip-label">Patient context</div>
      <div class="doctors-patient-strip-summary">
        <strong>{{ props.patient.name }}</strong>
        · {{ props.patient.oneLineSummary }} · {{ props.patient.reports.length }} reports,
        {{ props.patient.visits.length }} visit notes
      </div>
    </div>
    <button type="button" class="doctors-patient-strip-view" @click="emit('view')">View context</button>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-patient-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--border-accent-subtle);
  border-bottom: 0;
  border-radius: var(--sheet-radius) var(--sheet-radius) 0 0;
  background-color: var(--bg-accent-subtle);
}

.doctors-patient-strip-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-md);
  background-color: var(--blue-600);
  color: var(--white);
  font-weight: 600;
  letter-spacing: 0.025em;
  @include m.text-xs;
}

.doctors-patient-strip-copy {
  flex: 1;
  min-width: 0;
}

.doctors-patient-strip-label {
  margin-bottom: 1px;
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-patient-strip-summary {
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-xs;

  strong {
    color: var(--text-primary);
    font-weight: 600;
  }
}

.doctors-patient-strip-view {
  padding: 4px 10px;
  border: 1px solid var(--border-accent-subtle);
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-accent);
  font-weight: 600;
  white-space: nowrap;
  transition: border-color 0.15s ease;
  @include m.text-xs;
  @include m.focus-visible-ring;

  &:hover {
    border-color: var(--border-accent);
  }
}
</style>
