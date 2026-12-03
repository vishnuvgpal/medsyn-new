<script setup lang="ts">
import { ref } from 'vue'

import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

// Shown when the session ends while the doctor is working and cannot be
// renewed. It cannot be dismissed: the only way on is to sign in again.
const authStore = useMedaskDoctorsAuthStore()
const isLeaving = ref<boolean>(false)

async function signInAgain(): Promise<void> {
  isLeaving.value = true
  // Clears what is left of the session; the route gate then opens the sign-in screen.
  await authStore.signOut()
}
</script>

<template>
  <div class="doctors-session-expired-root">
    <div class="doctors-session-expired-backdrop" />
    <div class="doctors-session-expired" role="alertdialog" aria-modal="true" aria-label="Session expired">
      <div class="doctors-session-expired-icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="4" y="10" width="16" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      </div>
      <p class="doctors-session-expired-title">You have been signed out</p>
      <p class="doctors-session-expired-copy">
        For your security, MedSyn signs you out after a period without activity. Sign in again to carry on. Your chats are saved.
      </p>
      <button type="button" class="doctors-session-expired-action" :disabled="isLeaving" @click="signInAgain">
        Sign in again
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-session-expired-backdrop {
  @include m.overlay;
  z-index: 1500;
}

.doctors-session-expired {
  @include m.dialog-panel(400px);
  z-index: 1501;
}

.doctors-session-expired-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
  border-radius: var(--radius-full);
  background-color: var(--bg-tertiary);
  color: var(--text-tertiary);
}

.doctors-session-expired-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-lg;
}

.doctors-session-expired-copy {
  margin: 4px 0 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-session-expired-action {
  @include m.button-primary(true);
  width: 100%;
  margin-top: 32px;
}
</style>
