<script setup lang="ts">
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'

const props = withDefaults(
  defineProps<{
    title: string
    backTo?: string
    showSummarise?: boolean
    documentCount?: number
    isDocumentsPanelOpen?: boolean
  }>(),
  {
    backTo: '',
    showSummarise: false,
    documentCount: 0,
    isDocumentsPanelOpen: false,
  },
)

const emit = defineEmits<{
  back: []
  summarise: []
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
        class="doctors-chat-topbar-icon-button"
        aria-label="Back"
        @click="emit('back')"
      >
        <DoctorsIcon name="chevron-left" :size="16" />
      </button>
      <div class="doctors-chat-topbar-title">{{ props.title }}</div>
    </div>
    <div class="doctors-chat-topbar-actions">
      <button
        v-if="props.showSummarise"
        type="button"
        class="doctors-chat-topbar-action"
        @click="emit('summarise')"
      >
        <DoctorsIcon name="list" :size="14" />
        <span>Summarise</span>
      </button>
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
        type="button"
        class="doctors-chat-topbar-icon-button"
        aria-label="Copy question"
        @click="emit('copy')"
      >
        <DoctorsIcon name="copy" :size="14" />
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-chat-topbar {
  flex-shrink: 0;
  min-width: 0;
  flex-wrap: wrap;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.875rem 2rem;
  border-bottom: 1px solid var(--medask-ink-200);
  background-color: #fff;
}

.doctors-chat-topbar-leading,
.doctors-chat-topbar-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.doctors-chat-topbar-leading {
  flex: 1 1 8rem;
  min-width: 0;
}

.doctors-chat-topbar-actions {
  flex: 0 1 auto;
  min-width: 0;
  flex-wrap: wrap;
}

.doctors-chat-topbar-title {
  min-width: 0;
  max-width: min(34rem, 100%);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--medask-ink-900);
}

.doctors-chat-topbar-icon-button,
.doctors-chat-topbar-action {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  height: 2.125rem;
  padding: 0 0.875rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.625rem;
  background-color: #fff;
  color: var(--medask-ink-700);
  font-size: 0.8125rem;
  font-weight: 600;
}

.doctors-chat-topbar-action.is-on {
  border-color: var(--medask-teal-500);
  background-color: var(--medask-teal-50);
  color: var(--medask-teal-700);
}

.doctors-chat-topbar-icon-button {
  width: 2.125rem;
  padding: 0;
}

@media (max-width: 767px) {
  .doctors-chat-topbar {
    display: none;
  }
}
</style>
