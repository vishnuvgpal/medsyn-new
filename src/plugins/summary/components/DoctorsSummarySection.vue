<script setup lang="ts">
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import type { DoctorsClinicalSummarySection } from '@/types/medaskDoctors'

const props = defineProps<{
  section: DoctorsClinicalSummarySection
}>()
</script>

<template>
  <article class="doctors-summary-section">
    <h3 class="doctors-summary-section-title">{{ props.section.title }}</h3>
    <p class="doctors-summary-section-body">{{ props.section.body }}</p>

    <div v-if="props.section.safety.length > 0" class="doctors-summary-safety">
      <div class="doctors-summary-safety-heading">
        <DoctorsIcon name="alert" :size="13" />
        <span>Safety</span>
      </div>
      <ul class="doctors-summary-safety-list">
        <li v-for="item in props.section.safety" :key="item">{{ item }}</li>
      </ul>
    </div>

  </article>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-summary-section {
  padding: 16px 0;
  border-bottom: 1px solid var(--border-secondary);

  &:last-child {
    border-bottom: 0;
  }
}

.doctors-summary-section-title {
  margin: 0 0 6px;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-summary-section-body {
  margin: 0;
  color: var(--text-secondary);
  white-space: pre-wrap;
  @include m.text-sm;
}

.doctors-summary-safety {
  margin-top: 10px;
  padding: 8px 12px;
  border-left: 3px solid var(--fg-warning-primary);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  background-color: var(--bg-warning-primary);
}

.doctors-summary-safety-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-warning-primary);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  @include m.text-xs;
}

.doctors-summary-safety-list {
  margin: 4px 0 0;
  padding-left: 18px;
  color: var(--text-primary);
  @include m.text-sm;
}
</style>
