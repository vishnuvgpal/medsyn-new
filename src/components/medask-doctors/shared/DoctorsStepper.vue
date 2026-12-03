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
.doctors-stepper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 2rem;
}

.doctors-stepper-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;

  &.is-done {
    color: var(--medask-teal-600);
  }

  &.is-active {
    color: var(--medask-navy-800);
  }

  &.is-pending {
    color: var(--medask-ink-400);
  }
}

.doctors-stepper-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 999px;
  border: 1.5px solid var(--medask-ink-200);
  font-size: 0.75rem;

  .is-done & {
    border-color: var(--medask-teal-500);
    background-color: var(--medask-teal-500);
    color: #fff;
  }

  .is-active & {
    border-color: var(--medask-navy-800);
    background-color: var(--medask-navy-800);
    color: #fff;
  }

  .is-pending & {
    background-color: #fff;
    color: var(--medask-ink-400);
  }
}

.doctors-stepper-label {
  white-space: nowrap;
}

.doctors-stepper-line {
  flex: 1;
  min-width: 1.25rem;
  height: 1.5px;
  background-color: var(--medask-ink-200);
}
</style>
