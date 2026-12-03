<script setup lang="ts">
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'

const props = withDefaults(
  defineProps<{
    title: string
    backTo?: string
    showSummarise?: boolean
    /** Offer "PDF": save the conversation through the browser's print dialog. */
    showSavePdf?: boolean
    documentCount?: number
    isDocumentsPanelOpen?: boolean
    /** A new conversation has nothing to copy and no documents yet, so its bar shows the title only. */
    hideActions?: boolean
  }>(),
  {
    backTo: '',
    showSummarise: false,
    showSavePdf: false,
    documentCount: 0,
    isDocumentsPanelOpen: false,
    hideActions: false,
  },
)

const emit = defineEmits<{
  back: []
  summarise: []
  savePdf: []
  copy: []
  toggleDocuments: []
}>()
</script>

<template>
  <div class="doctors-chat-topbar">
    <div class="doctors-chat-topbar-leading">
      <button
        v-if="props.backTo"
        type="button"
        class="doctors-chat-topbar-icon-button is-back"
        aria-label="Back"
        @click="emit('back')"
      >
        <DoctorsIcon name="chevron-left" :size="16" />
      </button>
      <div class="doctors-chat-topbar-title">{{ props.title }}</div>
    </div>
    <div v-if="!props.hideActions" class="doctors-chat-topbar-actions">
      <button
        type="button"
        class="doctors-chat-topbar-action"
        :class="{ 'is-on': props.isDocumentsPanelOpen }"
        :aria-pressed="props.isDocumentsPanelOpen"
        @click="emit('toggleDocuments')"
      >
        <DoctorsIcon name="document" :size="14" />
        <span>Documents · {{ props.documentCount }}</span>
      </button>
      <button
        v-if="props.showSummarise"
        type="button"
        class="doctors-chat-topbar-action"
        aria-label="Summarise this chat"
        title="Summarise this chat"
        @click="emit('summarise')"
      >
        <DoctorsIcon name="list" :size="14" />
        <span class="doctors-chat-topbar-action-label">Summarise</span>
      </button>
      <button
        v-if="props.showSavePdf"
        type="button"
        class="doctors-chat-topbar-action"
        aria-label="Save this chat as a PDF"
        title="Save this chat as a PDF"
        @click="emit('savePdf')"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
        </svg>
        <span class="doctors-chat-topbar-action-label">PDF</span>
      </button>
      <button
        type="button"
        class="doctors-chat-topbar-icon-button"
        aria-label="Copy question"
        title="Copy question"
        @click="emit('copy')"
      >
        <DoctorsIcon name="copy" :size="14" />
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-chat-topbar {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  min-height: 65px;
  padding: 0.875rem 2rem;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-chat-topbar-leading {
  display: flex;
  flex: 1 1 8rem;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.doctors-chat-topbar-actions {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.doctors-chat-topbar-title {
  min-width: 0;
  max-width: min(34rem, 100%);
  color: var(--text-primary);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-chat-topbar-action,
.doctors-chat-topbar-icon-button {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  font-weight: 600;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    border-color: var(--border-primary);
    background-color: var(--bg-secondary);
  }

  &.is-on {
    border-color: var(--border-accent);
    background-color: var(--bg-accent-subtle);
    color: var(--text-accent);
  }
}

.doctors-chat-topbar-icon-button {
  width: 36px;
  padding: 0;

  &.is-back {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    border-color: transparent;
    background-color: transparent;
    color: var(--text-tertiary);

    &:hover {
      border-color: transparent;
      background-color: var(--bg-tertiary);
      color: var(--text-primary);
    }
  }
}

@media (max-width: 767px) {
  .doctors-chat-topbar {
    min-height: 0;
    padding: 12px 16px;
  }

  .doctors-chat-topbar-leading {
    gap: 8px;
  }

  .doctors-chat-topbar-actions {
    gap: 4px;
  }

  .doctors-chat-topbar-action-label {
    display: none;
  }
}
</style>
