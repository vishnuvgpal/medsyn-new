<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  isStreaming: boolean
  statusMessages: readonly string[]
}>()

const latestStatus = computed<string>(() => {
  return props.statusMessages[props.statusMessages.length - 1] ?? 'Thinking…'
})
</script>

<template>
  <div
    v-if="props.isStreaming"
    class="doctors-streaming-indicator"
    data-testid="doctors-streaming-indicator"
  >
    <span class="doctors-streaming-dot" aria-hidden="true" />
    <span class="doctors-streaming-label">{{ latestStatus }}</span>
  </div>
</template>

<style scoped lang="scss">
.doctors-streaming-indicator {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  max-width: 51.25rem;
  margin: 0.75rem auto 0;
  padding: 0.625rem 1rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.875rem;
  background-color: #fff;
  font-size: 0.78125rem;
  font-weight: 600;
  color: var(--medask-ink-500);
}

.doctors-streaming-dot {
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background-color: var(--medask-teal-500);
  animation: doctors-streaming-pulse 1s ease-in-out infinite;
}

@keyframes doctors-streaming-pulse {
  0%,
  100% {
    opacity: 0.35;
  }

  50% {
    opacity: 1;
  }
}
</style>
