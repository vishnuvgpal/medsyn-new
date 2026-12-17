<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { storeToRefs } from 'pinia'

import DoctorsUsageCard from '@/components/medask-doctors/chat/DoctorsUsageCard.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

// Usage lives here, opened from the account menu, not in the menu beside the
// chat. The figures and wording are the usage card's; this is only the frame.
const uiStore = useMedaskDoctorsUiStore()
const chatStore = useMedaskDoctorsChatStore()
const { isUsageOpen } = storeToRefs(uiStore)
const { usage } = storeToRefs(chatStore)

/** True when the usage answer carries credit facts or says the deployment is unmetered. */
const hasDetails = computed<boolean>(
  (): boolean =>
    usage.value !== null &&
    (usage.value.accounting_enforcement_mode === 'off' || usage.value.allocation_state !== undefined),
)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isUsageOpen.value) {
    uiStore.closeUsage()
  }
}

onMounted((): void => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount((): void => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div v-if="isUsageOpen" class="doctors-usage-dialog-root">
    <div class="doctors-usage-dialog-backdrop" @click="uiStore.closeUsage()" />
    <div class="doctors-usage-dialog" role="dialog" aria-modal="true" aria-label="Usage">
      <header class="doctors-usage-dialog-header">
        <h2 class="doctors-usage-dialog-title">Usage</h2>
        <button
          type="button"
          class="doctors-usage-dialog-close"
          aria-label="Close usage"
          @click="uiStore.closeUsage()"
        >
          <DoctorsIcon name="close" :size="16" />
        </button>
      </header>
      <DoctorsUsageCard v-if="hasDetails" :usage="usage" :show-daily-usage="false" />
      <p v-else class="doctors-usage-dialog-empty">
        Usage details are not available right now.
      </p>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-usage-dialog-backdrop {
  z-index: 1350;
  @include m.overlay;
}

.doctors-usage-dialog {
  z-index: 1351;
  @include m.dialog-panel(400px);
}

.doctors-usage-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.doctors-usage-dialog-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-lg;
}

.doctors-usage-dialog-close {
  flex-shrink: 0;
  @include m.button-icon(32px);
}

.doctors-usage-dialog-empty {
  margin: 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

/* Rows read larger here than they did in the menu. */
.doctors-usage-dialog :deep(.doctors-usage-row) {
  padding: 10px 0;
  border-bottom: 1px solid var(--border-secondary);
  @include m.text-sm;

  &:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  &:first-child {
    padding-top: 0;
  }
}

.doctors-usage-dialog :deep(.doctors-usage-note) {
  @include m.text-sm;
}

/* On a phone the dialog is a sheet that rises from the bottom. */
@include m.below-md {
  .doctors-usage-dialog {
    top: auto;
    bottom: 0;
    left: 0;
    width: 100vw;
    max-width: none;
    padding: 20px 20px calc(24px + env(safe-area-inset-bottom, 0px));
    border-radius: var(--sheet-radius) var(--sheet-radius) 0 0;
    transform: none;
  }
}
</style>
