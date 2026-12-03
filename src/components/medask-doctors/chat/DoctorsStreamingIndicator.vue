<script setup lang="ts">
import { computed } from 'vue'

import { doctorsStatusWords } from '@/lib/doctorsStatusWords'

const props = defineProps<{
  isStreaming: boolean
  statusMessages: readonly string[]
}>()

// One line, in the doctor's words. The server's own wording is never shown.
const latestStatus = computed<string>(() => {
  return doctorsStatusWords(props.statusMessages[props.statusMessages.length - 1])
})
</script>

<template>
  <div
    v-if="props.isStreaming"
    class="doctors-streaming-indicator"
    data-testid="doctors-streaming-indicator"
    role="status"
    aria-live="polite"
  >
    <span class="doctors-streaming-dot" aria-hidden="true" />
    <span class="doctors-streaming-label">{{ latestStatus }}</span>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-streaming-indicator {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  color: var(--text-secondary);
  font-weight: 500;
  @include m.text-sm;
}

.doctors-streaming-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent);
  animation: doctors-streaming-pulse 1.2s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .doctors-streaming-dot {
    animation: none;
  }
}
</style>
