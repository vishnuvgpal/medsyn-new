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
    <div class="doctors-mobile-topbar-title">{{ props.title }}</div>
    <div class="doctors-mobile-topbar-slot">
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-mobile-topbar {
  flex-shrink: 0;
  min-width: 0;
  display: none;
}

@media (max-width: 767px) {
  .doctors-mobile-topbar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 3.25rem;
    padding: 0 0.75rem;
    border-bottom: 1px solid var(--medask-ink-200);
    background-color: #fff;
  }

  .doctors-mobile-topbar-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    border: 0;
    border-radius: 0.75rem;
    background-color: transparent;
    color: var(--medask-ink-700);
  }

  .doctors-mobile-topbar-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--medask-ink-900);
  }

  .doctors-mobile-topbar-slot {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
}
</style>
