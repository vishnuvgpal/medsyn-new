<script setup lang="ts">
import { computed } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { conversationDocumentFormatFamily } from '@/lib/conversationDocumentFormats'
import type { DoctorsConversationDocument } from '@/types/medaskDoctors'
import { formatDocumentSize } from '@/types/medaskDoctors'

const props = defineProps<{
  conversationDocument: DoctorsConversationDocument
}>()

const emit = defineEmits<{
  remove: [payload: { conversationDocumentId: string }]
  attach: [payload: { conversationDocumentId: string }]
}>()

const formatFamily = computed<string>(
  (): string =>
    conversationDocumentFormatFamily({ documentType: props.conversationDocument.documentType }),
)

const sizeLabel = computed<string>(
  (): string =>
    formatDocumentSize({ documentSizeInBytes: props.conversationDocument.documentSizeInBytes }),
)

const uploadedLabel = computed<string>((): string => {
  const created: Date = new Date(props.conversationDocument.createdAt)
  if (Number.isNaN(created.getTime())) {
    return '—'
  }
  const now: Date = new Date()
  const isToday: boolean = created.toDateString() === now.toDateString()
  const time: string = created.toTimeString().slice(0, 5)
  if (isToday) {
    return `Today · ${time}`
  }
  return `${created.toISOString().slice(0, 10)} · ${time}`
})

const statusLabel = computed<string>((): string => {
  if (props.conversationDocument.status === 'uploading') {
    return `Uploading · ${props.conversationDocument.progress}%`
  }
  if (props.conversationDocument.status === 'failed') {
    return props.conversationDocument.errorLabel ?? 'Upload failed'
  }
  return 'Ready for context'
})

function onRemove(): void {
  emit('remove', { conversationDocumentId: props.conversationDocument.id })
}

function onAttach(): void {
  emit('attach', { conversationDocumentId: props.conversationDocument.id })
}
</script>

<template>
  <article
    class="doctors-doc-card"
    :class="`is-${props.conversationDocument.status}`"
    @click="onAttach"
  >
    <div class="doctors-doc-thumb" :class="`format-${formatFamily}`">
      <span class="doctors-doc-thumb-tile">
        <DoctorsIcon name="document" :size="16" />
        <span class="doctors-doc-thumb-tile-label">
          {{ props.conversationDocument.documentType.toUpperCase() }}
        </span>
      </span>
    </div>
    <div class="doctors-doc-main">
      <div class="doctors-doc-name" :title="props.conversationDocument.documentName">
        {{ props.conversationDocument.documentName }}
      </div>
      <div class="doctors-doc-meta">
        <span class="doctors-format-badge" :class="`format-${formatFamily}`">
          {{ props.conversationDocument.documentType }}
        </span>
        <span>{{ sizeLabel }}</span>
        <span aria-hidden="true">·</span>
        <span>{{ uploadedLabel }}</span>
      </div>
      <div class="doctors-doc-status" :class="`is-${props.conversationDocument.status}`">
        <span class="doctors-doc-status-dot"></span>{{ statusLabel }}
      </div>
      <div v-if="props.conversationDocument.status === 'uploading'" class="doctors-doc-progress">
        <div
          class="doctors-doc-progress-bar"
          :style="{ width: `${props.conversationDocument.progress}%` }"
        ></div>
      </div>
    </div>
    <button
      type="button"
      class="doctors-doc-remove"
      :aria-label="`Remove ${props.conversationDocument.documentName}`"
      @click.stop="onRemove"
    >
      <DoctorsIcon name="close" :size="13" />
    </button>
  </article>
</template>

<style scoped lang="scss">
.doctors-doc-card {
  position: relative;
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 1px solid var(--medask-ink-200);
  border-left: 3px solid var(--medask-teal-500);
  border-radius: 0.75rem;
  background-color: #fff;
  cursor: pointer;
}

.doctors-doc-card.is-uploading {
  border-left-color: var(--medask-state-uploading);
}

.doctors-doc-card.is-failed {
  border-left-color: var(--medask-state-failed);
  background-color: var(--medask-state-failed-bg);
}

/* Thumbnail: CSS-only format tile — no stored thumbnail images (§4.6). */
.doctors-doc-thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 3.4375rem;
  flex-shrink: 0;
  border-radius: 0.5rem;
  overflow: hidden;
  background-color: var(--format-txt-bg);
  color: var(--format-txt-fg);
}

.doctors-doc-thumb-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1875rem;
  width: 100%;
  height: 100%;
}

.doctors-doc-thumb-tile-label {
  font-size: 0.5625rem;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.doctors-doc-thumb.format-pdf {
  background-color: var(--format-pdf-bg);
  color: var(--format-pdf-fg);
}

.doctors-doc-thumb.format-doc {
  background-color: var(--format-doc-bg);
  color: var(--format-doc-fg);
}

.doctors-doc-thumb.format-img {
  background-color: var(--format-img-bg);
  color: var(--format-img-fg);
}

.doctors-doc-main {
  flex: 1;
  min-width: 0;
}

.doctors-doc-name {
  /* Clears the absolutely-positioned remove button. */
  padding-right: 1.375rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.4;
  color: var(--medask-ink-900);
}

.doctors-doc-meta {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin-top: 0.25rem;
  font-size: 0.71875rem;
  color: var(--medask-ink-500);
  font-variant-numeric: tabular-nums;
}

.doctors-format-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.3125rem;
  border-radius: 0.3125rem;
  background-color: var(--format-txt-bg);
  color: var(--format-txt-fg);
  font-size: 0.625rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.doctors-format-badge.format-pdf {
  background-color: var(--format-pdf-bg);
  color: var(--format-pdf-fg);
}

.doctors-format-badge.format-doc {
  background-color: var(--format-doc-bg);
  color: var(--format-doc-fg);
}

.doctors-format-badge.format-img {
  background-color: var(--format-img-bg);
  color: var(--format-img-fg);
}

.doctors-doc-status {
  display: inline-flex;
  align-items: center;
  gap: 0.3125rem;
  margin-top: 0.4375rem;
  font-size: 0.6875rem;
  font-weight: 700;
}

.doctors-doc-status.is-ready {
  color: var(--medask-state-ready);
}

.doctors-doc-status.is-uploading {
  color: var(--medask-state-uploading);
}

.doctors-doc-status.is-failed {
  color: var(--medask-state-failed);
}

.doctors-doc-status-dot {
  width: 0.4375rem;
  height: 0.4375rem;
  border-radius: 999px;
  background-color: currentColor;
}

.doctors-doc-status.is-uploading .doctors-doc-status-dot {
  animation: doctors-streaming-pulse 1s ease-in-out infinite;
}

.doctors-doc-progress {
  height: 0.25rem;
  margin-top: 0.4375rem;
  border-radius: 999px;
  background-color: var(--medask-ink-100);
  overflow: hidden;
}

.doctors-doc-progress-bar {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #d9a13c, #b76e00);
  transition: width 0.2s linear;
}

.doctors-doc-remove {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 0;
  border-radius: 0.4375rem;
  background-color: transparent;
  color: var(--medask-ink-400);
}

.doctors-doc-remove:hover {
  background-color: var(--medask-ink-100);
  color: var(--medask-state-failed);
}
</style>
