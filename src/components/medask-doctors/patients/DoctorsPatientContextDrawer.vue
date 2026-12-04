<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { DOCTORS_PATIENT_SEX_LABELS } from '@/types/medaskDoctorsPatients'
import type { DoctorsPatient, DoctorsPatientReport, DoctorsPatientVisit } from '@/types/medaskDoctorsPatients'

// What answers in a patient chat are based on. The patient's name and record
// number are never sent with a question, so neither is listed here.
//
// A note or a report opens over the chat (the chat page shows it), so the
// doctor reads it without leaving the conversation.
const props = withDefaults(
  defineProps<{
    isOpen: boolean
    patient: DoctorsPatient
    /** A note or report is open on top of this panel; Escape then belongs to it. */
    isCovered?: boolean
  }>(),
  { isCovered: false },
)

const emit = defineEmits<{
  close: []
  viewVisit: [visit: DoctorsPatientVisit]
  viewReport: [report: DoctorsPatientReport]
}>()

const conditions = computed<string[]>((): string[] => [
  ...props.patient.primaryConditions,
  ...props.patient.secondaryConditions,
])
const latestVisit = computed<DoctorsPatientVisit | undefined>(
  (): DoctorsPatientVisit | undefined => props.patient.visits[0],
)
const hasNothingRecorded = computed<boolean>(
  (): boolean =>
    conditions.value.length === 0 &&
    props.patient.importantNotes.trim() === '' &&
    props.patient.visits.length === 0 &&
    props.patient.reports.length === 0,
)

/** "Uploaded Apr 20, 2026" is shown as "Apr 20" in this narrow list. */
function shortDate(uploadedLabel: string): string {
  return uploadedLabel.replace(/^Uploaded\s+/i, '').split(',')[0] ?? ''
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.isOpen && !props.isCovered) emit('close')
}

onMounted((): void => {
  document.addEventListener('keydown', onKeydown)
})

onUnmounted((): void => {
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="doctors-patient-context-backdrop" :class="{ 'is-visible': props.isOpen }" @click="emit('close')" />
  <aside
    class="doctors-patient-context"
    :class="{ 'is-open': props.isOpen }"
    :aria-hidden="!props.isOpen"
    :inert="!props.isOpen"
    aria-label="Patient context"
  >
    <div class="doctors-patient-context-head">
      <div>
        <div class="doctors-patient-context-title">Patient context</div>
        <div class="doctors-patient-context-sub">
          What you entered and uploaded for this patient. Answers in this chat are based on it. The patient's name and record number are never sent.
        </div>
      </div>
      <button type="button" class="doctors-patient-context-close" aria-label="Close" @click="emit('close')">
        <DoctorsIcon name="close" :size="16" />
      </button>
    </div>

    <div class="doctors-patient-context-body">
      <section class="doctors-patient-context-section">
        <div class="doctors-patient-context-label">Age and sex</div>
        <div class="doctors-patient-context-text">
          {{ props.patient.age }} years, {{ DOCTORS_PATIENT_SEX_LABELS[props.patient.sex].toLowerCase() }}
        </div>
      </section>

      <div v-if="hasNothingRecorded" class="doctors-patient-context-empty">
        No conditions, notes or reports yet. Add them in the patient's details or upload a report.
      </div>

      <template v-else>
        <section v-if="conditions.length > 0" class="doctors-patient-context-section">
          <div class="doctors-patient-context-label">Conditions</div>
          <div class="doctors-patient-context-chips">
            <span v-for="condition in conditions" :key="condition">{{ condition }}</span>
          </div>
        </section>

        <section v-if="props.patient.importantNotes" class="doctors-patient-context-section">
          <div class="doctors-patient-context-label">Important notes</div>
          <div class="doctors-patient-context-text">{{ props.patient.importantNotes }}</div>
        </section>

        <section v-if="latestVisit" class="doctors-patient-context-section">
          <div class="doctors-patient-context-label">Latest visit note</div>
          <div class="doctors-patient-context-visit">
            <div class="doctors-patient-context-visit-date">{{ latestVisit.dateLabel }}</div>
            <div class="doctors-patient-context-visit-notes">{{ latestVisit.notes }}</div>
            <button type="button" class="doctors-patient-context-link" @click="emit('viewVisit', latestVisit)">
              View note
            </button>
          </div>
        </section>

        <section v-if="props.patient.reports.length > 0" class="doctors-patient-context-section">
          <div class="doctors-patient-context-label">Reports</div>
          <div class="doctors-patient-context-reports">
            <button
              v-for="report in props.patient.reports"
              :key="report.id"
              type="button"
              @click="emit('viewReport', report)"
            >
              <DoctorsIcon name="document" :size="14" />
              <span class="doctors-patient-context-report-title">{{ report.title }}</span>
              <span class="doctors-patient-context-report-date">{{ shortDate(report.uploadedLabel) }}</span>
            </button>
          </div>
        </section>
      </template>
    </div>

    <div class="doctors-patient-context-foot">
      <RouterLink
        class="doctors-patient-context-link"
        :to="{ path: `/patients/${props.patient.id}`, query: { edit: '1' } }"
        @click="emit('close')"
      >
        Edit patient
      </RouterLink>
    </div>
  </aside>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-patient-context-backdrop {
  @include m.overlay;
  z-index: 1150;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;

  &.is-visible {
    opacity: 1;
    pointer-events: auto;
  }
}

.doctors-patient-context {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1151;
  display: flex;
  flex-direction: column;
  width: 380px;
  max-width: 100%;
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-lg);
  @include m.raised-surface;
  transform: translateX(100%);
  transition: transform 0.25s ease;

  &.is-open {
    transform: translateX(0);
  }
}

.doctors-patient-context-head {
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-secondary);
}

.doctors-patient-context-title {
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.01em;
  @include m.text-md;
}

.doctors-patient-context-sub {
  margin-top: 4px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-patient-context-close {
  @include m.button-icon(28px);
  flex-shrink: 0;
}

.doctors-patient-context-body {
  flex: 1;
  padding: 20px 24px;
  overflow-y: auto;
}

.doctors-patient-context-section {
  margin-bottom: 20px;

  &:last-child {
    margin-bottom: 0;
  }
}

.doctors-patient-context-label {
  margin-bottom: 8px;
  color: var(--text-tertiary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-patient-context-text {
  color: var(--text-primary);
  @include m.text-sm;
}

.doctors-patient-context-empty {
  padding: 24px 20px;
  border: 1px dashed var(--border-primary);
  border-radius: var(--radius-xl);
  color: var(--text-tertiary);
  text-align: center;
  @include m.text-sm;
}

.doctors-patient-context-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  span {
    padding: 4px 10px;
    border-radius: var(--radius-2xl);
    background-color: var(--bg-accent-subtle);
    color: var(--text-accent);
    font-weight: 600;
    @include m.text-xs;
  }
}

.doctors-patient-context-visit {
  padding: 12px 14px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
}

.doctors-patient-context-visit-date {
  margin-bottom: 4px;
  color: var(--text-secondary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-patient-context-visit-notes {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-primary);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  @include m.text-sm;
}

.doctors-patient-context-link {
  display: inline-block;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-accent);
  font-weight: 600;
  text-decoration: none;
  @include m.text-sm;

  &:hover {
    text-decoration: underline;
  }
}

.doctors-patient-context-visit .doctors-patient-context-link {
  margin-top: 8px;
}

.doctors-patient-context-reports {
  overflow: hidden;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);

  button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 14px;
    border: 0;
    background-color: transparent;
    color: var(--text-primary);
    text-align: left;
    @include m.text-sm;
    @include m.focus-visible-ring;

    svg {
      flex-shrink: 0;
      color: var(--text-tertiary);
    }

    &:hover {
      background-color: var(--bg-secondary);
    }

    & + button {
      border-top: 1px solid var(--border-tertiary);
    }
  }
}

.doctors-patient-context-report-title {
  flex: 1;
  min-width: 0;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-patient-context-report-date {
  color: var(--text-tertiary);
  white-space: nowrap;
  @include m.text-xs;
}

.doctors-patient-context-foot {
  flex-shrink: 0;
  padding: 16px 24px;
  border-top: 1px solid var(--border-secondary);
}

@media (prefers-reduced-motion: reduce) {
  .doctors-patient-context,
  .doctors-patient-context-backdrop {
    transition: none;
  }
}
</style>
