<script setup lang="ts">
import { storeToRefs } from 'pinia'

import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

const uiStore = useMedaskDoctorsUiStore()
const { toastQueue } = storeToRefs(uiStore)
</script>

<template>
  <div class="doctors-toast-host">
    <div
      v-for="toast in toastQueue"
      :key="toast.id"
      class="doctors-toast-item"
      role="status"
      aria-live="polite"
    >
      <svg class="doctors-toast-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      <span>{{ toast.message }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-toast-host {
  position: fixed;
  bottom: 24px;
  left: 50%;
  z-index: 1400;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  transform: translateX(-50%);
}

.doctors-toast-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  max-width: 420px;
  padding: 10px 18px;
  border-radius: var(--radius-md);
  background-color: var(--bg-inverse);
  color: var(--text-inverse);
  box-shadow: var(--shadow-lg);
  font-weight: 500;
  pointer-events: auto;
  @include m.text-sm;
}

.doctors-toast-icon {
  flex-shrink: 0;
  margin-top: 3px;
  opacity: 0.7;
}

@include m.below-md {
  .doctors-toast-host {
    right: 16px;
    left: 16px;
    transform: none;
  }

  .doctors-toast-item {
    width: 100%;
  }
}
</style>
