<script setup lang="ts">
import { computed } from 'vue'

import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import type { DoctorsPatientReport } from '@/types/medaskDoctorsPatients'

// One report in a patient's list, in whichever state it is in: uploading,
// being read, failed, unreadable, or ready to open.
const props = defineProps<{
  report: DoctorsPatientReport
}>()

const emit = defineEmits<{
  open: []
  retry: []
  /** Pick another file, after one that could not be read. */
  replace: []
  delete: []
}>()

const canOpen = computed<boolean>((): boolean => props.report.status === 'ready')
const canDelete = computed<boolean>(
  (): boolean => props.report.status === 'ready' || props.report.status === 'failed',
)

function open(): void {
  if (canOpen.value) emit('open')
}
</script>

<template>
  <div
    class="doctors-report-row"
    :class="[`is-${props.report.status}`, { 'is-openable': canOpen }]"
    :role="canOpen ? 'button' : undefined"
    :tabindex="canOpen ? 0 : undefined"
    @click="open"
    @keydown.enter.self="open"
  >
    <div class="doctors-report-row-icon" :class="`is-${props.report.kind}`">
      <svg v-if="props.report.kind === 'image'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
      <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" />
      </svg>
    </div>

    <div class="doctors-report-row-copy">
      <div class="doctors-report-row-title">{{ props.report.title }}</div>

      <div v-if="props.report.status === 'uploading'" class="doctors-report-row-meta is-progress">
        <span class="doctors-report-row-bar">
          <span :style="{ width: `${props.report.progress}%` }" />
        </span>
        <span>Uploading {{ props.report.progress }}%</span>
      </div>
      <div v-else-if="props.report.status === 'processing'" class="doctors-report-row-meta is-progress" role="status">
        <DoctorsSpinner :size="11" />
        Reading the report…
      </div>
      <div v-else-if="props.report.status === 'failed'" class="doctors-report-row-meta is-failed" role="alert">
        Upload failed. Check your connection and try again.
      </div>
      <template v-else-if="props.report.status === 'unreadable'">
        <div class="doctors-report-row-meta">
          {{ props.report.sizeLabel }} · {{ props.report.uploadedLabel }} ·
          <span class="doctors-report-row-unreadable">Could not read this file</span>
        </div>
        <div class="doctors-report-row-meta is-second">No text could be found. Try a clearer copy of the report.</div>
      </template>
      <div v-else class="doctors-report-row-meta">
        {{ props.report.sizeLabel }} · {{ props.report.uploadedLabel }} ·
        <span class="doctors-report-row-read">Read</span>
      </div>
    </div>

    <button v-if="props.report.status === 'failed'" type="button" class="doctors-report-row-action" @click.stop="emit('retry')">
      Retry
    </button>
    <template v-if="props.report.status === 'unreadable'">
      <button type="button" class="doctors-report-row-action" @click.stop="emit('replace')">Upload a clearer copy</button>
      <button type="button" class="doctors-report-row-action" @click.stop="emit('delete')">Delete</button>
    </template>
    <button
      v-if="canDelete"
      type="button"
      class="doctors-report-row-delete"
      title="Delete"
      :aria-label="`Delete ${props.report.title}`"
      @click.stop="emit('delete')"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
      </svg>
    </button>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-report-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  padding: 14px 18px;
  transition: background-color 0.15s ease;

  & + & {
    border-top: 1px solid var(--border-tertiary);
  }

  &.is-openable {
    cursor: pointer;

    &:hover {
      background-color: var(--bg-secondary);
    }

    &:focus-visible {
      outline: 2px solid var(--focus-ring);
      outline-offset: -2px;
    }
  }

  &:hover .doctors-report-row-delete {
    opacity: 1;
  }
}

.doctors-report-row-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-xl);
  background-color: var(--bg-secondary);
  color: var(--text-link);

  &.is-pdf {
    background-color: var(--bg-error-primary);
    color: var(--text-error-primary);
  }

  &.is-image {
    background-color: var(--bg-accent-subtle);
    color: var(--text-accent);
  }
}

.doctors-report-row-copy {
  flex: 1;
  min-width: 60%;
}

.doctors-report-row-title {
  color: var(--text-primary);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-report-row-meta {
  color: var(--text-tertiary);
  @include m.text-xs;

  &.is-progress {
    display: flex;
    align-items: center;
    gap: 6px;
    font-variant-numeric: tabular-nums;
  }

  &.is-failed {
    color: var(--text-error-primary);
    font-weight: 500;
  }

  &.is-second {
    margin-top: 2px;
  }
}

.doctors-report-row-bar {
  width: 128px;
  height: 6px;
  margin-right: 2px;
  overflow: hidden;
  border-radius: var(--radius-full);
  background-color: var(--bg-quaternary);

  span {
    display: block;
    height: 100%;
    border-radius: var(--radius-full);
    background-color: var(--text-accent);
    transition: width 0.2s ease;
  }
}

.doctors-report-row-read {
  color: var(--text-success-primary);
  font-weight: 500;
}

.doctors-report-row-unreadable {
  color: var(--fg-warning-primary);
  font-weight: 500;
}

.doctors-report-row-action {
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  box-shadow: var(--shadow-xs);
  font-weight: 600;
  white-space: nowrap;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    background-color: var(--bg-secondary);
  }
}

.doctors-report-row-delete {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-tertiary);
  opacity: 0;
  transition: opacity 0.15s ease, background-color 0.15s ease, color 0.15s ease;

  &:hover {
    background-color: var(--bg-error-primary);
    color: var(--text-error-primary);
  }

  &:focus-visible {
    opacity: 1;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (hover: none) {
    opacity: 1;
  }
}
</style>
