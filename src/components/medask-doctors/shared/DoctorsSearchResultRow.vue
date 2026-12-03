<script setup lang="ts">
import type { DoctorsSearchResult } from '@/types/medaskDoctors'

const props = defineProps<{
  result: DoctorsSearchResult
  focused: boolean
}>()

const emit = defineEmits<{
  select: []
  focus: []
}>()

function avatarGradient(result: DoctorsSearchResult): string {
  if (result.type !== 'patient') {
    return ''
  }

  if (result.avatar_tone === 'teal') {
    return 'linear-gradient(135deg, #4DBDB5, #1F8F87)'
  }

  if (result.avatar_tone === 'warm') {
    return 'linear-gradient(135deg, #D4A574, #A87446)'
  }

  return 'linear-gradient(135deg, #C7D4E5, #5B7BA0)'
}
</script>

<template>
  <button
    type="button"
    class="doctors-search-row"
    :class="{ 'is-focused': props.focused }"
    @click="emit('select')"
    @mouseenter="emit('focus')"
  >
    <div
      class="doctors-search-row-icon"
      :class="{ 'is-chat': props.result.type === 'chat' }"
      :style="props.result.type === 'patient' ? { background: avatarGradient(props.result) } : {}"
    >
      <span v-if="props.result.type === 'patient'">{{ props.result.initials }}</span>
      <span v-else>💬</span>
    </div>
    <div class="doctors-search-row-copy">
      <div class="doctors-search-row-title">{{ props.result.title }}</div>
      <div class="doctors-search-row-meta">{{ props.result.meta }}</div>
    </div>
  </button>
</template>

<style scoped lang="scss">
.doctors-search-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.625rem;
  border: 0;
  border-radius: 0.75rem;
  background-color: transparent;
  text-align: left;
  transition: background-color 0.15s ease;

  &:hover,
  &.is-focused {
    background-color: var(--medask-ink-100);
  }
}

.doctors-search-row-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.625rem;
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;

  &.is-chat {
    background-color: var(--medask-ink-100);
    color: var(--medask-ink-700);
    font-size: 0.875rem;
  }
}

.doctors-search-row-copy {
  min-width: 0;
}

.doctors-search-row-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.84375rem;
  font-weight: 600;
  color: var(--medask-ink-900);
}

.doctors-search-row-meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 0.125rem;
  font-size: 0.75rem;
  color: var(--medask-ink-500);
}
</style>
