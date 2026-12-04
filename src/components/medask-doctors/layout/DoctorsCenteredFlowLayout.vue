<script setup lang="ts">
import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'

const props = defineProps<{
  stepInfo?: string
}>()
</script>

<template>
  <div class="doctors-centered-layout">
    <header class="doctors-centered-header">
      <DoctorsLogo class="doctors-centered-logo" :height="32" />
      <div class="doctors-centered-header-copy">
        <span v-if="props.stepInfo">{{ props.stepInfo }}</span>
        <slot name="header-action" />
      </div>
    </header>
    <div class="doctors-centered-content">
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-centered-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--bg-secondary);
  @include m.on-grey-surface;
}

.doctors-centered-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 48px;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-centered-header-copy {
  display: flex;
  align-items: center;
  gap: 16px;
  color: var(--text-tertiary);
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-centered-content {
  display: flex;
  flex: 1;
  justify-content: center;
  padding: 56px 32px;
}

@include m.below-md {
  .doctors-centered-header {
    padding: 16px;
  }

  .doctors-centered-header-copy {
    gap: 12px;
    @include m.text-xs;
  }

  .doctors-centered-content {
    padding: 24px 16px;
  }
}
</style>
