<script setup lang="ts">
import medsynLogoUrl from '@/assets/medask-doctors/medsyn-logo-light.svg'

const props = defineProps<{
  stepInfo?: string
}>()
</script>

<template>
  <div class="doctors-centered-layout">
    <header class="doctors-centered-header">
      <img class="doctors-centered-logo" :src="medsynLogoUrl" alt="MedSyn" />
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
.doctors-centered-layout {
  min-height: 100vh;
  background-color: var(--medask-ink-50);
}

.doctors-centered-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 3rem;
  border-bottom: 1px solid var(--medask-ink-200);
  background-color: #fff;
}

.doctors-centered-logo {
  display: block;
  height: 2rem;
  width: auto;
}

.doctors-centered-header-copy {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 0.875rem;
  color: var(--medask-ink-500);
}

.doctors-centered-content {
  display: flex;
  justify-content: center;
  padding: 1.5rem 1rem 3rem;
}

@media (max-width: 767px) {
  .doctors-centered-header {
    padding: 1rem 1rem;
  }

  .doctors-centered-content {
    padding: 1.5rem 1rem 2rem;
  }
}
</style>
