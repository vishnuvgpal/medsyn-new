<script setup lang="ts">
import { storeToRefs } from 'pinia'

import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

const uiStore = useMedaskDoctorsUiStore()
const { confirmDialog } = storeToRefs(uiStore)

async function handleConfirm(): Promise<void> {
  const dialog = confirmDialog.value
  if (!dialog) {
    return
  }

  await dialog.on_confirm()
  uiStore.closeConfirmDialog()
}

function handleCancel(): void {
  const dialog = confirmDialog.value
  if (dialog?.on_cancel) {
    dialog.on_cancel()
  }
  uiStore.closeConfirmDialog()
}
</script>

<template>
  <div v-if="confirmDialog" class="doctors-confirm-root">
    <div class="doctors-confirm-backdrop" @click="handleCancel" />
    <div class="doctors-confirm-card" role="dialog" aria-modal="true" :aria-label="confirmDialog.title">
      <div v-if="confirmDialog.danger" class="doctors-confirm-danger">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
        </svg>
      </div>
      <h2 class="doctors-confirm-title">{{ confirmDialog.title }}</h2>
      <p class="doctors-confirm-body">{{ confirmDialog.body }}</p>
      <div class="doctors-confirm-actions">
        <button type="button" class="doctors-confirm-cancel" @click="handleCancel">
          {{ confirmDialog.cancel_label }}
        </button>
        <button
          type="button"
          class="doctors-confirm-accept"
          :class="{ 'is-danger': confirmDialog.danger }"
          @click="handleConfirm"
        >
          {{ confirmDialog.confirm_label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-confirm-backdrop {
  z-index: 1350;
  @include m.overlay;
}

.doctors-confirm-card {
  z-index: 1351;
  @include m.dialog-panel(440px);
}

.doctors-confirm-danger {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: 14px;
  border-radius: var(--radius-md);
  background-color: var(--bg-error-primary);
  color: var(--text-error-primary);
}

.doctors-confirm-title {
  margin: 0 0 6px;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.01em;
  @include m.text-md;
}

.doctors-confirm-body {
  margin: 0 0 32px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.doctors-confirm-cancel {
  @include m.button-secondary(true);
}

.doctors-confirm-accept {
  @include m.button-primary(true);

  &.is-danger {
    background-color: var(--bg-error-solid);
    color: var(--white);

    &:hover:not(:disabled) {
      background-color: var(--bg-error-solid_hover);
    }
  }
}

@include m.below-md {
  .doctors-confirm-actions {
    flex-direction: column-reverse;
  }
}
</style>
