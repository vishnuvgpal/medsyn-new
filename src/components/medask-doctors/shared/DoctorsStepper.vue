<script setup lang="ts">
export interface DoctorsStep {
  label: string
  state: 'done' | 'active' | 'pending'
}

const props = defineProps<{
  steps: DoctorsStep[]
}>()
</script>

<template>
  <div class="doctors-stepper">
    <template v-for="(step, index) in props.steps" :key="`${step.label}-${index}`">
      <div class="doctors-stepper-item" :class="`is-${step.state}`">
        <span class="doctors-stepper-dot">
          <span v-if="step.state === 'done'">✓</span>
          <span v-else>{{ index + 1 }}</span>
        </span>
        <span class="doctors-stepper-label">{{ step.label }}</span>
      </div>
      <div
        v-if="index < props.steps.length - 1"
        class="doctors-stepper-line"
      />
    </template>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-stepper {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 32px;
}

.doctors-stepper-item {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-tertiary);
  font-weight: 600;
  @include m.text-sm;

  &.is-done { color: var(--text-accent); }
  &.is-active { color: var(--text-primary); }
}

.doctors-stepper-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 1.5px solid var(--border-secondary);
  border-radius: var(--radius-full);
  background-color: var(--bg-primary);
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-stepper-item.is-done .doctors-stepper-dot,
.doctors-stepper-item.is-active .doctors-stepper-dot {
  border-color: var(--button-primary-bg);
  background-color: var(--button-primary-bg);
  color: var(--button-primary-fg);
}

.doctors-stepper-line {
  flex: 1;
  min-width: 20px;
  height: 1.5px;
  background-color: var(--bg-quaternary);
}
</style>
