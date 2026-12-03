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
      :class="{ 'is-active': props.active }"
      :title="props.historyDate.fullDateLabel"
      role="button"
      tabindex="0"
      @click="emit('select')"
      @keydown.enter.prevent="emit('select')"
    >
      <span class="doctors-sidebar-chat-icon">💬</span>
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
      class="doctors-sidebar-chat-link is-active"
      :title="props.historyDate.fullDateLabel"
    >
      <span class="doctors-sidebar-chat-icon">💬</span>
      <input
        ref="renameInput"
        v-model="renameValue"
        class="doctors-sidebar-chat-input"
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
        Rename
      </button>
      <button
        type="button"
        class="doctors-sidebar-chat-menu-item is-danger"
        @click="emit('delete')"
      >
        Delete
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-sidebar-chat-item {
  position: relative;
}

.doctors-sidebar-chat-link {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 0;
  border-radius: 0.75rem;
  background-color: transparent;
  color: rgba(255, 255, 255, 0.8);
  text-align: left;

  &:hover,
  &.is-active {
    background-color: rgba(43, 168, 160, 0.2);
    color: #fff;
  }
}

.doctors-sidebar-chat-icon {
  opacity: 0.68;
}

.doctors-sidebar-chat-copy {
  flex: 1;
  min-width: 0;
}

.doctors-sidebar-chat-date {
  display: block;
  font-size: 0.6875rem;
  margin-top: 0.25rem;
  color: var(--medask-ink-200);
}

.doctors-sidebar-chat-title {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.84375rem;
  font-weight: 500;
}

.doctors-sidebar-chat-menu-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.375rem;
  height: 1.375rem;
  border: 0;
  border-radius: 0.5rem;
  background-color: transparent;
  color: rgba(255, 255, 255, 0.64);
}

.doctors-sidebar-chat-menu {
  position: absolute;
  top: calc(100% + 0.25rem);
  right: 0.25rem;
  z-index: 12;
  min-width: 9rem;
  padding: 0.25rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  background-color: #fff;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
}

.doctors-sidebar-chat-menu-item {
  display: block;
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 0;
  border-radius: 0.625rem;
  background-color: transparent;
  color: var(--medask-ink-800);
  font-size: 0.8125rem;
  font-weight: 500;
  text-align: left;

  &:hover {
    background-color: var(--medask-ink-100);
  }

  &.is-danger {
    color: #c13f3f;
  }
}

.doctors-sidebar-chat-input {
  width: 100%;
  min-width: 0;
  padding: 0.25rem 0.5rem;
  border: 1.5px solid var(--medask-teal-500);
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  color: var(--medask-ink-900);
}
.doctors-sidebar-chat-status {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.6875rem;
  margin-top: 0.25rem;
  color: var(--medask-ink-200);
}
.doctors-sidebar-chat-status-dot {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 50%;
  background: currentColor;
  animation: doctors-sidebar-chat-pulse 1.2s ease-in-out infinite;
}
@keyframes doctors-sidebar-chat-pulse {
  50% {
    opacity: 0.3;
  }
}
@media (prefers-reduced-motion: reduce) {
  .doctors-sidebar-chat-status-dot {
    animation: none;
  }
}
</style>
