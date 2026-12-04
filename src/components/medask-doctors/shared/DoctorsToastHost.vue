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
  <div class="doctors-toast-host" :class="{ 'has-titled': toastQueue.some((toast: DoctorsToast): boolean => Boolean(toast.title)) }">
    <div
      v-for="toast in toastQueue"
      :key="toast.id"
      class="doctors-toast-item"
      :class="{ 'is-error': toast.tone === 'error', 'has-title': Boolean(toast.title) }"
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
      <span v-if="toast.title" class="doctors-toast-text">
        <span class="doctors-toast-title">{{ toast.title }}</span>
        <span class="doctors-toast-message is-secondary">{{ toast.message }}</span>
      </span>
      <span v-else class="doctors-toast-message">{{ toast.message }}</span>
      <button v-if="toast.action" type="button" class="doctors-toast-action" @click="runAction(toast)">
        {{ toast.action.label }}
      </button>
      <button
        v-if="toast.isDismissible"
        type="button"
        class="doctors-toast-close"
        aria-label="Close"
        @click="uiStore.dismissToast({ id: toast.id })"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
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

// A toast with a title: bold first line, quieter message under it.
.doctors-toast-item.has-title {
  max-width: 440px;
  padding: 12px 12px 12px 16px;
}

.doctors-toast-item.has-title .doctors-toast-icon {
  margin-top: 4px;
  color: var(--toast-icon-success);
  opacity: 1;
}

.doctors-toast-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.doctors-toast-title {
  font-weight: 600;
}

.doctors-toast-message.is-secondary {
  font-weight: 400;
  opacity: 0.8;
}

.doctors-toast-close {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin: -2px -2px 0 4px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  opacity: 0.7;
  cursor: pointer;
  @include m.focus-visible-ring;

  &:hover {
    opacity: 1;
  }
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

  // On a phone the question box sits at the bottom, so a longer message
  // (with a title) shows under the top bar instead of over the box.
  .doctors-toast-host.has-titled {
    top: 64px;
    bottom: auto;
  }
}
</style>
