<script setup lang="ts">
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'

const props = withDefaults(
  defineProps<{
    title: string
    backTo?: string
    documentCount?: number
    isDocumentsPanelOpen?: boolean
    canExport?: boolean
    /** A new conversation has nothing to copy and no documents yet, so its bar shows the title only. */
    hideActions?: boolean
  }>(),
  {
    backTo: '',
    documentCount: 0,
    isDocumentsPanelOpen: false,
    canExport: true,
    hideActions: false,
  },
)

const emit = defineEmits<{
  back: []
  copy: []
  pdf: []
  toggleDocuments: []
}>()
</script>

<template>
  <div
    class="doctors-chat-topbar"
    :class="{ 'has-back': Boolean(props.backTo), 'is-title-only': props.hideActions }"
  >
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
      <!-- Plugin actions (FR-27 27.b IP-5); the core renders none itself. -->
      <slot name="actions" />
      <button
        type="button"
        class="doctors-chat-topbar-action"
        :disabled="!props.canExport"
        aria-label="Save conversation as PDF"
        title="Save conversation as PDF"
        @click="emit('pdf')"
      >
        <DoctorsIcon name="download" :size="14" />
        <span class="doctors-chat-topbar-action-label">PDF</span>
      </button>
      <button
        type="button"
        class="doctors-chat-topbar-icon-button"
        :disabled="!props.canExport"
        aria-label="Copy conversation"
        title="Copy conversation"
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
  border: 1px solid var(--border-card);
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

.doctors-chat-topbar-icon-button:disabled,
.doctors-chat-topbar-action:disabled {
  cursor: not-allowed;
  opacity: 0.45;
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
    gap: 6px;
  }

  /* The phone top bar already shows the title, so it is not repeated here. */
  .doctors-chat-topbar-title {
    display: none;
  }

  .doctors-chat-topbar:not(.has-back) .doctors-chat-topbar-leading {
    display: none;
  }

  .doctors-chat-topbar.is-title-only:not(.has-back) {
    display: none;
  }

  .doctors-chat-topbar-action-label {
    display: none;
  }
}
</style>
