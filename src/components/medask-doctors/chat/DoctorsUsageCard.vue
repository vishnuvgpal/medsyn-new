<script setup lang="ts">
import { computed } from 'vue'

import type { DoctorsUsageSnapshot } from '@/types/medaskDoctors'

const props = defineProps<{
  usage: DoctorsUsageSnapshot | null
}>()

// Placeholder thresholds. The real limits arrive with the usage-limits work;
// until then the card reads the percentage the server already sends.
const NEAR_LIMIT_PERCENTAGE: number = 75
const LIMIT_PERCENTAGE: number = 100

const usedPercentage = computed<number>((): number => props.usage?.used_percentage ?? 0)

const level = computed<'ok' | 'near' | 'out'>((): 'ok' | 'near' | 'out' => {
  if (usedPercentage.value >= LIMIT_PERCENTAGE) return 'out'
  if (usedPercentage.value >= NEAR_LIMIT_PERCENTAGE) return 'near'
  return 'ok'
})

const footerLabel = computed<string>((): string => {
  const resetsLabel: string = props.usage?.resets_at_label ?? 'Resets at 12:00 AM'
  if (level.value === 'out') return resetsLabel.replace(/^Resets/, 'New questions resume')
  if (level.value === 'near') return `Running low. ${resetsLabel}`
  return resetsLabel
})
</script>

<template>
  <div class="doctors-usage-card" :class="`is-${level}`">
    <div class="doctors-usage-header">
      <span>Today&apos;s usage</span>
      <span class="doctors-usage-value">{{ level === 'out' ? 'Used up' : `${usedPercentage}%` }}</span>
    </div>
    <div
      class="doctors-usage-track"
      role="progressbar"
      :aria-valuenow="usedPercentage"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-label="Today's usage"
    >
      <div class="doctors-usage-bar" :style="{ width: `${Math.min(100, usedPercentage)}%` }" />
    </div>
    <div class="doctors-usage-footer">{{ footerLabel }}</div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-usage-card {
  position: relative;
  z-index: 1;
  margin: 8px 12px 0;
  padding: 12px 8px;
  border-top: 1px solid var(--border-secondary);
}

.doctors-usage-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  color: var(--text-secondary);
  font-weight: 500;
  @include m.text-xs;
}

.doctors-usage-value {
  color: var(--text-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.doctors-usage-track {
  height: 6px;
  margin-bottom: 6px;
  border-radius: var(--radius-full);
  background-color: var(--bg-quaternary);
  overflow: hidden;
}

.doctors-usage-bar {
  height: 100%;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent);
  transition: width 0.2s ease;
}

.doctors-usage-footer {
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-usage-card.is-near {
  .doctors-usage-value { color: var(--text-warning-primary); }
  .doctors-usage-bar { background-color: var(--fg-warning-primary); }
}

.doctors-usage-card.is-out {
  .doctors-usage-value { color: var(--text-error-primary); }
  .doctors-usage-bar { background-color: var(--bg-error-solid); }
}
</style>
