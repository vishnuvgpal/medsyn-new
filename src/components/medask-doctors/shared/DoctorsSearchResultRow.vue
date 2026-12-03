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
      <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    </div>
    <div class="doctors-search-row-copy">
      <div class="doctors-search-row-title">{{ props.result.title }}</div>
      <div class="doctors-search-row-meta">{{ props.result.meta }}</div>
    </div>
  </button>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-search-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: var(--radius-xl);
  background-color: transparent;
  text-align: left;
  transition: background-color 0.15s ease;

  &:hover,
  &.is-focused {
    background-color: var(--bg-tertiary);
  }
}

.doctors-search-row-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-xl);
  color: var(--white);
  font-weight: 600;
  letter-spacing: 0.025em;
  @include m.text-xs;

  &.is-chat {
    background-color: var(--bg-tertiary);
    color: var(--text-secondary);
  }
}

.doctors-search-row.is-focused .doctors-search-row-icon.is-chat,
.doctors-search-row:hover .doctors-search-row-icon.is-chat {
  background-color: var(--bg-quaternary);
}

.doctors-search-row-copy {
  flex: 1;
  min-width: 0;
}

.doctors-search-row-title {
  color: var(--text-primary);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-search-row-meta {
  margin-top: 2px;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-xs;
}
</style>
