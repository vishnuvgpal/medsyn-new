<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import type {
  DoctorsConversationSummary,
  DoctorsConversationHistoryDate,
} from '@/types/medaskDoctors'

/** Presentation inputs for one conversation history row. */
interface DoctorsSidebarChatItemProps {
  /** Conversation represented by this row. */
  conversation: DoctorsConversationSummary
  /** Precomputed date labels; no date math belongs here. */
  historyDate: DoctorsConversationHistoryDate
  /** Whether this conversation is in the current route. */
  active: boolean
  /** Show live-answer status instead of the date, except while renaming. */
  isAwaitingAnswer?: boolean
}
const props = defineProps<DoctorsSidebarChatItemProps>()

const emit = defineEmits<{
  select: []
  rename: [title: string]
  delete: []
}>()

const isMenuOpen = ref<boolean>(false)
const isRenaming = ref<boolean>(false)
const renameInput = ref<HTMLInputElement | null>(null)
const renameValue = ref<string>(props.conversation.title)

watch(isRenaming, async (value: boolean): Promise<void> => {
  if (!value) {
    return
  }

  await nextTick()
  renameInput.value?.focus()
  renameInput.value?.select()
})

function startRename(): void {
  renameValue.value = props.conversation.title
  isMenuOpen.value = false
  isRenaming.value = true
}

function cancelRename(): void {
  isRenaming.value = false
  renameValue.value = props.conversation.title
}

function handleDelete(): void {
  isMenuOpen.value = false
  emit('delete')
}

function commitRename(): void {
  const nextTitle: string = renameValue.value.trim()
  if (!nextTitle) {
    cancelRename()
    return
  }

  isRenaming.value = false
  emit('rename', nextTitle)
}
</script>

<template>
  <div class="doctors-sidebar-chat-item">
    <div
      v-if="!isRenaming"
      class="doctors-sidebar-chat-link"
      :class="{ 'is-active': props.active, 'is-menu-open': isMenuOpen }"
      :title="props.historyDate.fullDateLabel"
      role="button"
      tabindex="0"
      @click="emit('select')"
      @keydown.enter.prevent="emit('select')"
    >
      <span class="doctors-sidebar-chat-copy">
        <span class="doctors-sidebar-chat-title">{{
          props.conversation.title
        }}</span>
        <span
          v-if="props.isAwaitingAnswer"
          class="doctors-sidebar-chat-status"
          role="status"
        >
          <span
            class="doctors-sidebar-chat-status-dot"
            aria-hidden="true"
          ></span
          >Answering…
        </span>
        <time
          v-else-if="props.historyDate.dateTime !== null"
          :class="
            props.historyDate.label === null
              ? 'visually-hidden'
              : 'doctors-sidebar-chat-date'
          "
          :datetime="props.historyDate.dateTime"
          :title="props.historyDate.fullDateLabel"
          :aria-label="props.historyDate.fullDateLabel"
          >{{
            props.historyDate.label ?? props.historyDate.fullDateLabel
          }}</time
        >
        <span v-else class="doctors-sidebar-chat-date">Date unavailable</span>
      </span>
      <button
        type="button"
        class="doctors-sidebar-chat-menu-trigger"
        aria-label="Chat options"
        @click.stop="isMenuOpen = !isMenuOpen"
      >
        <DoctorsIcon name="more-vertical" :size="13" />
      </button>
    </div>
    <div
      v-else
      class="doctors-sidebar-chat-link is-active is-renaming"
      :title="props.historyDate.fullDateLabel"
    >
      <input
        ref="renameInput"
        v-model="renameValue"
        class="doctors-sidebar-chat-input"
        aria-label="Chat name"
        @blur="commitRename"
        @keydown.enter.prevent="commitRename"
        @keydown.esc.prevent="cancelRename"
      />
    </div>
    <div v-if="isMenuOpen" class="doctors-sidebar-chat-menu">
      <button
        type="button"
        class="doctors-sidebar-chat-menu-item"
        @click="startRename"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
        </svg>
        Rename
      </button>
      <div class="doctors-sidebar-chat-menu-divider" />
      <button
        type="button"
        class="doctors-sidebar-chat-menu-item is-danger"
        @click="handleDelete"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
        </svg>
        Delete
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-sidebar-chat-item {
  position: relative;
}

.doctors-sidebar-chat-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
  }

  &.is-active {
    border-color: var(--border-secondary);
    background-color: var(--bg-primary);
    color: var(--text-primary);
    box-shadow: var(--shadow-xs);
  }
}

.doctors-sidebar-chat-copy {
  flex: 1;
  min-width: 0;
}

.doctors-sidebar-chat-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-sidebar-chat-date {
  display: block;
  color: var(--text-tertiary);
  font-weight: 400;
  @include m.text-xs;
}

.doctors-sidebar-chat-status {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-accent);
  font-weight: 500;
  @include m.text-xs;
}

.doctors-sidebar-chat-status-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent);
  animation: doctors-streaming-pulse 1.2s ease-in-out infinite;
}

.doctors-sidebar-chat-menu-trigger {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-right: -4px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-tertiary);
  opacity: 0;
  transition: opacity 0.15s ease, background-color 0.15s ease;

  &:hover {
    background-color: var(--bg-quaternary);
    color: var(--text-primary);
  }
}

.doctors-sidebar-chat-link:hover .doctors-sidebar-chat-menu-trigger,
.doctors-sidebar-chat-link:focus-within .doctors-sidebar-chat-menu-trigger,
.doctors-sidebar-chat-link.is-menu-open .doctors-sidebar-chat-menu-trigger {
  opacity: 1;
}

.doctors-sidebar-chat-link.is-menu-open .doctors-sidebar-chat-menu-trigger {
  background-color: var(--bg-quaternary);
}

.doctors-sidebar-chat-input {
  flex: 1;
  min-width: 0;
  padding: 2px 8px;
  border: 1.5px solid var(--border-accent);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  outline: none;
  @include m.text-sm;
  @include m.focus-shadow;
}

.doctors-sidebar-chat-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 4px;
  z-index: 5;
  min-width: 160px;
  padding: 4px;
  @include m.menu-panel;
}

.doctors-sidebar-chat-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-primary);
  font-weight: 500;
  text-align: left;
  @include m.text-sm;

  svg {
    flex-shrink: 0;
    color: var(--text-tertiary);
  }

  &:hover {
    background-color: var(--bg-tertiary);
  }

  &.is-danger {
    color: var(--text-error-primary);

    svg {
      color: inherit;
    }

    &:hover {
      background-color: var(--bg-error-primary);
    }
  }
}

.doctors-sidebar-chat-menu-divider {
  height: 1px;
  margin: 4px 0;
  background-color: var(--bg-quaternary);
}

@media (prefers-reduced-motion: reduce) {
  .doctors-sidebar-chat-status-dot {
    animation: none;
  }
}

@media (hover: none) {
  .doctors-sidebar-chat-menu-trigger {
    opacity: 1;
  }
}
</style>
