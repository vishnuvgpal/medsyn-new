<script setup lang="ts">
import type { DoctorsUsageSnapshot } from '@/types/medaskDoctors'

const props = defineProps<{
  usage: DoctorsUsageSnapshot | null
}>()
</script>

<template>
  <div class="doctors-usage-card">
    <div class="doctors-usage-header">
      <span>Today&apos;s usage</span>
      <span class="doctors-usage-value">{{ props.usage?.used_percentage ?? 0 }}%</span>
    </div>
    <div class="doctors-usage-track">
      <div
        class="doctors-usage-bar"
        :style="{ width: `${props.usage?.used_percentage ?? 0}%` }"
      />
    </div>
    <div class="doctors-usage-footer">{{ props.usage?.resets_at_label ?? 'Resets at 12:00 AM' }}</div>
  </div>
</template>

<style scoped lang="scss">
.doctors-usage-card {
  margin: 0.75rem 1rem 1rem;
  padding: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.875rem;
  background-color: rgba(255, 255, 255, 0.06);
}

.doctors-usage-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.625rem;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.62);
}

.doctors-usage-value {
  color: var(--medask-teal-400);
}

.doctors-usage-track {
  height: 0.375rem;
  margin-bottom: 0.5rem;
  border-radius: 999px;
  background-color: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.doctors-usage-bar {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #2ba8a0, #4dbdb5);
}

.doctors-usage-footer {
  font-size: 0.71875rem;
  color: rgba(255, 255, 255, 0.55);
}
</style>
