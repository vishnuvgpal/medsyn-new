<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { useGoogleIdentity } from '@/composables/useGoogleIdentity'

const GOOGLE_BUTTON_MAX_WIDTH: number = 400

const emit = defineEmits<{
  credential: [credential: string]
  error: [message: string]
}>()

const { isAvailable, renderButton } = useGoogleIdentity()
const containerRef = ref<HTMLElement | null>(null)

function containerWidth(container: HTMLElement): number {
  const measured: number = Math.floor(container.getBoundingClientRect().width)
  return Math.min(measured || GOOGLE_BUTTON_MAX_WIDTH, GOOGLE_BUTTON_MAX_WIDTH)
}

onMounted(async (): Promise<void> => {
  const container: HTMLElement | null = containerRef.value
  if (!container) {
    return
  }
  try {
    await renderButton({
      container,
      onCredential: (credential: string): void => emit('credential', credential),
      width: containerWidth(container),
    })
  } catch (error: unknown) {
    emit('error', error instanceof Error ? error.message : 'Google sign-in is unavailable.')
  }
})
</script>

<template>
  <div v-if="isAvailable" class="doctors-google-sign-in">
    <div ref="containerRef" class="doctors-google-sign-in-button" data-testid="google-sign-in-button" />
    <div class="doctors-google-sign-in-divider">
      <div />
      <span>or with email</span>
      <div />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-google-sign-in {
  @include m.fade-up(0.16s);
}

.doctors-google-sign-in-button {
  display: flex;
  justify-content: center;
  min-height: 44px;
}

.doctors-google-sign-in-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0;

  div {
    flex: 1;
    height: 1px;
    background-color: var(--bg-quaternary);
  }

  span {
    color: var(--text-tertiary);
    font-weight: 600;
    @include m.text-xs;
  }
}
</style>
