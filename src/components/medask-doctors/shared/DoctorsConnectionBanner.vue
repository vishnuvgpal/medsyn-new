<script setup lang="ts">
// A small banner at the top of the app when the connection drops, and a
// short "Back online" confirmation when it returns.
import { onBeforeUnmount, ref, watch } from 'vue'

import { useOnlineStatus } from '@/composables/useOnlineStatus'

const BACK_ONLINE_MS: number = 3000

const { isOnline } = useOnlineStatus()
const showBackOnline = ref<boolean>(false)
let backOnlineTimer: number | null = null

watch(isOnline, (online: boolean, wasOnline: boolean): void => {
  if (online && !wasOnline) {
    showBackOnline.value = true
    backOnlineTimer = window.setTimeout((): void => {
      showBackOnline.value = false
    }, BACK_ONLINE_MS)
  }
})

onBeforeUnmount((): void => {
  if (backOnlineTimer !== null) window.clearTimeout(backOnlineTimer)
})
</script>

<template>
  <div
    v-if="!isOnline || showBackOnline"
    class="doctors-connection-banner"
    :class="isOnline ? 'is-online' : 'is-offline'"
    role="status"
    aria-live="polite"
  >
    <svg v-if="isOnline" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
    <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M1 1l22 22M16.7 11.1A10.9 10.9 0 0 1 19 12.6M5 12.6a10.9 10.9 0 0 1 5.2-2.8M10.7 5.1A16 16 0 0 1 22.6 9M1.4 9a16 16 0 0 1 4.3-2.6M8.5 16.1a6 6 0 0 1 7 0M12 20h.01" />
    </svg>
    <span v-if="isOnline">Back online</span>
    <span v-else>You are offline. Answers will resume when the connection returns.</span>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-connection-banner {
  position: fixed;
  top: 12px;
  left: 50%;
  z-index: 1450;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-full);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  box-shadow: var(--shadow-lg);
  font-weight: 500;
  transform: translateX(-50%);
  @include m.text-sm;

  &.is-offline {
    border-color: color-mix(in srgb, var(--fg-warning-primary) 40%, transparent);
    background-color: var(--bg-warning-primary);
    color: var(--text-warning-primary);

    svg { color: var(--fg-warning-primary); }
  }

  &.is-online svg {
    color: var(--fg-success-primary);
  }
}

@include m.below-md {
  .doctors-connection-banner {
    top: 58px;
    right: 12px;
    left: 12px;
    border-radius: var(--radius-xl);
    transform: none;
  }
}
</style>
