<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'

// The frame every patient dialog sits in: title bar, scrolling body, footer buttons.
const props = defineProps<{
  title: string
}>()

const emit = defineEmits<{
  close: []
}>()

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') emit('close')
}

onMounted((): void => {
  document.addEventListener('keydown', onKeydown)
})

onUnmounted((): void => {
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="doctors-patient-dialog-root">
    <div class="doctors-patient-dialog-backdrop" @click="emit('close')" />
    <div class="doctors-patient-dialog" role="dialog" aria-modal="true" :aria-label="props.title">
      <div class="doctors-patient-dialog-head">
        <h2 class="doctors-patient-dialog-title">{{ props.title }}</h2>
        <button type="button" class="doctors-patient-dialog-close" aria-label="Close" @click="emit('close')">
          <DoctorsIcon name="close" :size="16" />
        </button>
      </div>
      <div class="doctors-patient-dialog-body">
        <slot />
      </div>
      <div class="doctors-patient-dialog-foot">
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-patient-dialog-backdrop {
  @include m.overlay;
  z-index: 1200;
}

.doctors-patient-dialog {
  position: fixed;
  top: 50%;
  left: 50%;
  z-index: 1201;
  display: flex;
  flex-direction: column;
  width: 540px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 48px);
  overflow: hidden;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  @include m.raised-surface;
  transform: translate(-50%, -50%);
}

.doctors-patient-dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid var(--border-secondary);
}

.doctors-patient-dialog-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.01em;
  @include m.text-md;
}

.doctors-patient-dialog-close {
  @include m.button-icon(32px);
  border: 0;
}

.doctors-patient-dialog-body {
  flex: 1;
  padding: 20px 24px;
  overflow-y: auto;
}

.doctors-patient-dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 24px;
  border-top: 1px solid var(--border-secondary);
  background-color: var(--bg-secondary);

  :slotted(button) {
    white-space: nowrap;
  }

  @media (max-width: 639px) {
    flex-direction: column-reverse;

    :slotted(button) {
      width: 100%;
    }
  }
}
</style>
