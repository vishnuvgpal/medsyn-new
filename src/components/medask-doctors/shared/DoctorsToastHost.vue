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
      <span class="doctors-toast-icon">✓</span>
      <span>{{ toast.message }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-toast-host {
  position: fixed;
  left: 50%;
  bottom: 1.5rem;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  transform: translateX(-50%);
  pointer-events: none;
}

.doctors-toast-item {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  max-width: calc(100vw - 3rem);
  padding: 0.7rem 1rem;
  border-radius: 0.75rem;
  background-color: var(--medask-ink-900);
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 500;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.24);
}

.doctors-toast-icon {
  color: var(--medask-teal-400);
  font-weight: 700;
}
</style>
