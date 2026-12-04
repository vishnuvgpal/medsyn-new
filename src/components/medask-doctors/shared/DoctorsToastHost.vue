<script setup lang="ts">
import { storeToRefs } from 'pinia'

import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsToast } from '@/types/medaskDoctors'

const uiStore = useMedaskDoctorsUiStore()
const { toastQueue } = storeToRefs(uiStore)

async function runAction(toast: DoctorsToast): Promise<void> {
  uiStore.dismissToast({ id: toast.id })
  await toast.action?.run()
}
</script>

<template>
  <div class="doctors-toast-host">
    <div
      v-for="toast in toastQueue"
      :key="toast.id"
      class="doctors-toast-item"
      :class="{ 'is-error': toast.tone === 'error' }"
      :role="toast.tone === 'error' ? 'alert' : 'status'"
      :aria-live="toast.tone === 'error' ? 'assertive' : 'polite'"
    >
      <svg v-if="toast.tone === 'error'" class="doctors-toast-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4M12 16h.01" />
      </svg>
      <svg v-else class="doctors-toast-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      <span class="doctors-toast-message">{{ toast.message }}</span>
      <button v-if="toast.action" type="button" class="doctors-toast-action" @click="runAction(toast)">
        {{ toast.action.label }}
      </button>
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
  @include m.raised-surface;
  font-weight: 500;
  pointer-events: auto;
  @include m.text-sm;
}

.doctors-toast-icon {
  flex-shrink: 0;
  margin-top: 3px;
  opacity: 0.7;
}

.doctors-toast-item.is-error .doctors-toast-icon {
  color: var(--red-400, #f87171);
  opacity: 1;
}

.doctors-toast-message {
  min-width: 0;
  overflow-wrap: anywhere;
}

.doctors-toast-action {
  flex-shrink: 0;
  margin-left: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
  @include m.text-sm;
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
