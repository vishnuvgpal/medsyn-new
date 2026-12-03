<script setup lang="ts">
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

const props = defineProps<{
  title: string
}>()

const uiStore = useMedaskDoctorsUiStore()
</script>

<template>
  <div class="doctors-mobile-topbar">
    <button
      type="button"
      class="doctors-mobile-topbar-button"
      aria-label="Open navigation"
      @click="uiStore.toggleMobileSidebar()"
    >
      <DoctorsIcon name="menu" :size="20" />
    </button>
    <div class="doctors-mobile-topbar-title">
      <!-- A patient chat puts the patient's name chip before the title. -->
      <slot name="title">{{ props.title }}</slot>
    </div>
    <div class="doctors-mobile-topbar-slot">
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-mobile-topbar {
  display: none;
}

@media (max-width: 767px) {
  .doctors-mobile-topbar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 8px;
    min-width: 0;
    height: 52px;
    padding: 0 12px;
    border-bottom: 1px solid var(--border-secondary);
    background-color: var(--bg-primary);
  }

  .doctors-mobile-topbar-button {
    flex-shrink: 0;
    border-radius: var(--radius-xl);
    color: var(--text-secondary);
    @include m.button-icon(40px);
  }

  .doctors-mobile-topbar-title {
    flex: 1;
    min-width: 0;
    color: var(--text-primary);
    font-weight: 600;
    letter-spacing: -0.01em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    @include m.text-md;
  }

  .doctors-mobile-topbar-slot {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 4px;
  }
}
</style>
