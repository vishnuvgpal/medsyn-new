<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import type { DoctorsPatientReport } from '@/types/medaskDoctorsPatients'

// Opens one stored report over the page: PDF pages or an image, with Download.
const props = defineProps<{
  patientId: string
  patientName: string
  report: DoctorsPatientReport
}>()

const emit = defineEmits<{
  close: []
}>()

const SKELETON_LINE_WIDTHS: readonly number[] = [100, 92, 96, 70, 100, 88, 60]

const phase = ref<'loading' | 'ready' | 'failed'>('loading')
const fileUrl = ref<string>('')
let request: AbortController | null = null

function releaseFile(): void {
  if (fileUrl.value) {
    URL.revokeObjectURL(fileUrl.value)
    fileUrl.value = ''
  }
}

async function open(): Promise<void> {
  request?.abort()
  request = new AbortController()
  phase.value = 'loading'
  releaseFile()
  try {
    const file: Blob = await medaskDoctorsApiClient.patients.getReportFile({
      patientId: props.patientId,
      reportId: props.report.id,
      signal: request.signal,
    })
    fileUrl.value = URL.createObjectURL(file)
    phase.value = 'ready'
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return
    }
    phase.value = 'failed'
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') emit('close')
}

onMounted(async (): Promise<void> => {
  document.addEventListener('keydown', onKeydown)
  await open()
})

onUnmounted((): void => {
  document.removeEventListener('keydown', onKeydown)
  request?.abort()
  releaseFile()
})
</script>

<template>
  <div class="doctors-report-viewer-root">
    <div class="doctors-report-viewer-backdrop" @click="emit('close')" />
    <div class="doctors-report-viewer" role="dialog" aria-modal="true" :aria-label="props.report.title">
      <div class="doctors-report-viewer-head">
        <div class="doctors-report-viewer-copy">
          <p class="doctors-report-viewer-title">{{ props.report.title }}</p>
          <p class="doctors-report-viewer-meta">
            {{ props.patientName }} · {{ props.report.sizeLabel }} · {{ props.report.uploadedLabel }} · Read
          </p>
        </div>
        <a
          v-if="phase === 'ready'"
          class="doctors-report-viewer-download"
          :href="fileUrl"
          :download="props.report.title"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
          <span>Download</span>
        </a>
        <button v-else type="button" class="doctors-report-viewer-download" disabled>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
          <span>Download</span>
        </button>
        <button type="button" class="doctors-report-viewer-close" aria-label="Close" @click="emit('close')">
          <DoctorsIcon name="close" :size="16" />
        </button>
      </div>

      <div class="doctors-report-viewer-body">
        <div v-if="phase === 'loading'" class="doctors-report-viewer-page" role="status" aria-label="Loading report">
          <div class="doctors-report-viewer-opening"><DoctorsSpinner :size="14" /> Opening report…</div>
          <span class="doctors-report-viewer-skeleton is-heading" />
          <span
            v-for="(width, index) in SKELETON_LINE_WIDTHS"
            :key="index"
            class="doctors-report-viewer-skeleton"
            :style="{ width: `${width}%` }"
          />
        </div>

        <div v-else-if="phase === 'failed'" class="doctors-report-viewer-failed">
          <div class="doctors-report-viewer-failed-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <p class="doctors-report-viewer-failed-title">This report could not be opened</p>
          <p class="doctors-report-viewer-failed-copy">
            The file may still be processing, or the connection dropped. Try again in a moment.
          </p>
          <div class="doctors-report-viewer-failed-actions">
            <button type="button" class="doctors-report-viewer-secondary" @click="emit('close')">Close</button>
            <button type="button" class="doctors-report-viewer-primary" @click="open">Try again</button>
          </div>
        </div>

        <img
          v-else-if="props.report.kind === 'image'"
          class="doctors-report-viewer-image"
          :src="fileUrl"
          :alt="props.report.title"
        />

        <iframe
          v-else-if="props.report.kind === 'pdf'"
          class="doctors-report-viewer-frame"
          :src="fileUrl"
          :title="props.report.title"
        />

        <div v-else class="doctors-report-viewer-failed">
          <p class="doctors-report-viewer-failed-title">Word files open on your device</p>
          <p class="doctors-report-viewer-failed-copy">Use Download to open this report in Word.</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-report-viewer-backdrop {
  @include m.overlay;
  z-index: 1200;
}

.doctors-report-viewer {
  position: fixed;
  inset: 32px;
  z-index: 1201;
  display: flex;
  flex-direction: column;
  max-width: 960px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  @include m.raised-surface;
}

.doctors-report-viewer-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--border-secondary);
}

.doctors-report-viewer-copy {
  flex: 1;
  min-width: 0;
}

.doctors-report-viewer-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-md;
}

.doctors-report-viewer-meta {
  margin: 0;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-xs;
}

.doctors-report-viewer-download {
  @include m.button-secondary;
}

.doctors-report-viewer-close {
  @include m.button-icon(36px);
}

.doctors-report-viewer-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 32px;
  overflow-y: auto;
  background-color: var(--bg-tertiary);
}

.doctors-report-viewer-page {
  width: 100%;
  max-width: 620px;
  margin: 0 auto;
  padding: 32px;
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-sm);
}

.doctors-report-viewer-opening {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-report-viewer-skeleton {
  display: block;
  height: 12px;
  margin-bottom: 12px;
  @include m.skeleton;

  &.is-heading {
    width: 50%;
    height: 20px;
    margin-bottom: 16px;
  }
}

.doctors-report-viewer-frame {
  flex: 1;
  width: 100%;
  max-width: 720px;
  min-height: 480px;
  margin: 0 auto;
  border: 0;
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-sm);
}

.doctors-report-viewer-image {
  display: block;
  max-width: min(720px, 100%);
  margin: 0 auto;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.doctors-report-viewer-failed {
  width: 100%;
  max-width: 420px;
  margin: 0 auto;
  padding: 32px;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-sm);
  text-align: center;
}

.doctors-report-viewer-failed-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin: 0 auto 16px;
  border-radius: var(--radius-full);
  background-color: var(--bg-error-primary);
  color: var(--fg-error-primary);
}

.doctors-report-viewer-failed-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-report-viewer-failed-copy {
  margin: 4px 0 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-report-viewer-failed-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 24px;
}

.doctors-report-viewer-secondary {
  @include m.button-secondary;
}

.doctors-report-viewer-primary {
  @include m.button-primary;
}

@include m.below-md {
  .doctors-report-viewer {
    inset: 12px;
  }

  .doctors-report-viewer-body {
    padding: 16px;
  }

  .doctors-report-viewer-download span {
    display: none;
  }
}
</style>
