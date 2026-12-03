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
    <div class="doctors-confirm-card" role="dialog" :aria-label="confirmDialog.title">
      <div v-if="confirmDialog.danger" class="doctors-confirm-danger">!</div>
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
.doctors-confirm-root {
  position: fixed;
  inset: 0;
  z-index: 1300;
}

.doctors-confirm-backdrop {
  position: absolute;
  inset: 0;
  background-color: rgba(13, 22, 38, 0.45);
}

.doctors-confirm-card {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(27.5rem, calc(100vw - 2rem));
  padding: 1.5rem;
  border-radius: 0.875rem;
  background-color: #fff;
  transform: translate(-50%, -50%);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.24);
}

.doctors-confirm-danger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  margin-bottom: 0.875rem;
  border-radius: 0.75rem;
  background-color: #fff1f1;
  color: #c13f3f;
  font-weight: 700;
}

.doctors-confirm-title {
  margin: 0 0 0.5rem;
  font-size: 1rem;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-confirm-body {
  margin: 0 0 1.25rem;
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--medask-ink-500);
}

.doctors-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.doctors-confirm-cancel,
.doctors-confirm-accept {
  height: 2.25rem;
  padding: 0 0.875rem;
  border: 1px solid transparent;
  border-radius: 0.625rem;
  font-size: 0.8125rem;
  font-weight: 600;
}

.doctors-confirm-cancel {
  background-color: transparent;
  color: var(--medask-ink-700);
}

.doctors-confirm-accept {
  background-color: var(--medask-navy-800);
  color: #fff;

  &.is-danger {
    background-color: #c13f3f;
  }
}
</style>
