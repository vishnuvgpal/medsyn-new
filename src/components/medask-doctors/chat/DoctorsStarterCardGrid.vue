<script setup lang="ts">
import type { DoctorsStarterPrompt } from '@/types/medaskDoctors'

const props = defineProps<{
  prompts: DoctorsStarterPrompt[]
}>()

const emit = defineEmits<{
  select: [promptId: string]
}>()

function iconForPrompt(prompt: DoctorsStarterPrompt): string {
  if (prompt.icon === 'document') {
    return '📄'
  }

  if (prompt.icon === 'bookmark') {
    return '🔖'
  }

  if (prompt.icon === 'check') {
    return '✓'
  }

  return 'ℹ︎'
}
</script>

<template>
  <div class="doctors-starter-grid">
    <button
      v-for="prompt in props.prompts"
      :key="prompt.id"
      type="button"
      class="doctors-starter-card"
      @click="emit('select', prompt.id)"
    >
      <div class="doctors-starter-card-icon">{{ iconForPrompt(prompt) }}</div>
      <div class="doctors-starter-card-copy">{{ prompt.prompt }}</div>
    </button>
  </div>
</template>

<style scoped lang="scss">
.doctors-starter-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  width: 100%;
  max-width: 45rem;
}

.doctors-starter-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.125rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.875rem;
  background-color: #fff;
  text-align: left;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--medask-teal-400);
    background-color: var(--medask-teal-50);
    transform: translateY(-1px);
  }
}

.doctors-starter-card-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 0.5rem;
  background-color: var(--medask-ink-100);
  color: var(--medask-navy-800);
  font-size: 0.875rem;
}

.doctors-starter-card-copy {
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--medask-ink-900);
}

@media (max-width: 767px) {
  .doctors-starter-grid {
    grid-template-columns: 1fr;
  }
}
</style>
