<script setup lang="ts">
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useMedaskDoctorsSummaryStore } from '@/plugins/summary/stores/medaskDoctorsSummary'

defineProps<{
  conversationId: string
}>()

const summaryStore = useMedaskDoctorsSummaryStore()
</script>

<template>
  <button
    type="button"
    class="summary-plugin-action"
    @click="summaryStore.requestSummarise()"
  >
    <DoctorsIcon name="list" :size="14" />
    <span>Summarise</span>
  </button>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

/* Matches the top bar's action buttons; the plugin owns its own button. */
.summary-plugin-action {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border-card);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  font-weight: 600;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    border-color: var(--border-primary);
    background-color: var(--bg-secondary);
  }
}
</style>
