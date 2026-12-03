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
@use '@/assets/css/doctors-mixins' as m;

.doctors-doc-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-primary);
  cursor: pointer;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: var(--border-primary);
  }

  &.is-failed {
    border-color: color-mix(in srgb, var(--fg-error-primary) 35%, transparent);
  }
}

.doctors-doc-thumb {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  background-color: var(--format-txt-bg);
  color: var(--format-txt-fg);
  overflow: hidden;

  &.format-pdf { background-color: var(--format-pdf-bg); color: var(--format-pdf-fg); }
  &.format-doc { background-color: var(--format-doc-bg); color: var(--format-doc-fg); }
  &.format-img { background-color: var(--format-img-bg); color: var(--format-img-fg); }
}

.doctors-doc-thumb-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.doctors-doc-thumb-tile-label {
  margin-top: 2px;
  font-size: 10px;
  line-height: 12px;
  font-weight: 600;
}

.doctors-doc-main {
  flex: 1;
  min-width: 0;
}

.doctors-doc-name {
  color: var(--text-primary);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-doc-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 6px;
  margin-top: 2px;
  color: var(--text-tertiary);
  @include m.text-xs;

  span {
    white-space: nowrap;
  }
}

.doctors-format-badge {
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  background-color: var(--format-txt-bg);
  color: var(--format-txt-fg);
  font-size: 11px;
  line-height: 16px;
  font-weight: 600;
  text-transform: uppercase;

  &.format-pdf { background-color: var(--format-pdf-bg); color: var(--format-pdf-fg); }
  &.format-doc { background-color: var(--format-doc-bg); color: var(--format-doc-fg); }
  &.format-img { background-color: var(--format-img-bg); color: var(--format-img-fg); }
}

.doctors-doc-status {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  color: var(--text-success-primary);
  font-weight: 500;
  @include m.text-xs;

  &.is-uploading { color: var(--text-secondary); }
  &.is-failed { color: var(--text-error-primary); }
}

.doctors-doc-status-dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: currentColor;
}

.doctors-doc-progress {
  height: 4px;
  margin-top: 6px;
  border-radius: var(--radius-full);
  background-color: var(--bg-quaternary);
  overflow: hidden;
}

.doctors-doc-progress-bar {
  height: 100%;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent);
  transition: width 0.2s ease;
}

.doctors-doc-remove {
  flex-shrink: 0;
  margin: -2px -2px 0 0;
  @include m.button-icon(24px);
}
</style>
