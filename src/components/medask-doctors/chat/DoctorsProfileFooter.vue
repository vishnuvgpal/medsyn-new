<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorSidebarSummary } from '@/types/medaskDoctors'

const props = defineProps<{
  summary: DoctorSidebarSummary | null
}>()

const authStore = useMedaskDoctorsAuthStore()
const uiStore = useMedaskDoctorsUiStore()
const menuOpen = ref<boolean>(false)
const router = useRouter()

/** Ask first, so a slip of the finger does not sign the doctor out mid-answer. */
function handleSignOut(): void {
  menuOpen.value = false
  uiStore.openConfirmDialog({
    title: 'Log out of this device?',
    body: 'Your chats stay saved. You will need your email and password, or Google, to sign in again.',
    confirm_label: 'Log out',
    cancel_label: 'Cancel',
    danger: false,
    on_confirm: async (): Promise<void> => {
      await authStore.signOut()
      // Navigation is handled by the isSignedIn watcher in DoctorsRouteGate.
    },
  })
}

function handleUsage(): void {
  menuOpen.value = false
  uiStore.openUsage()
}

async function handleAccountSettings(): Promise<void> {
  menuOpen.value = false
  await router.push('/settings')
}
</script>

<template>
  <div class="doctors-profile-footer">
    <button
      type="button"
      class="doctors-profile-trigger"
      :class="{ 'is-open': menuOpen }"
      aria-haspopup="menu"
      :aria-expanded="menuOpen"
      @click="menuOpen = !menuOpen"
    >
      <div class="doctors-profile-avatar">{{ props.summary?.initials ?? 'PS' }}</div>
      <div class="doctors-profile-copy">
        <div class="doctors-profile-name">{{ props.summary?.doctor_name ?? 'Dr. Priya Sharma' }}</div>
        <div class="doctors-profile-meta">{{ props.summary?.specialty_label ?? 'Cardiology' }} · {{ props.summary?.location_label ?? 'Mumbai' }}</div>
      </div>
      <span class="doctors-profile-more"><DoctorsIcon name="more-vertical" :size="14" /></span>
    </button>
    <div v-if="menuOpen" class="doctors-profile-menu" role="menu">
      <button
        v-if="MEDASK_DOCTORS_FLAGS.settings"
        type="button"
        class="doctors-profile-menu-item"
        role="menuitem"
        @click="handleAccountSettings"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
        <span>Account settings</span>
      </button>
      <button
        type="button"
        class="doctors-profile-menu-item"
        role="menuitem"
        data-testid="doctors-profile-usage"
        @click="handleUsage"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 20V10" />
          <path d="M10 20V4" />
          <path d="M16 20v-7" />
          <path d="M22 20H2" />
        </svg>
        <span>Usage</span>
      </button>
      <div class="doctors-profile-menu-divider" />
      <button
        type="button"
        class="doctors-profile-menu-item"
        role="menuitem"
        @click="handleSignOut"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        <span>Log out</span>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-profile-footer {
  position: relative;
}

.doctors-profile-trigger {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 20px;
  border: 0;
  background-color: transparent;
  color: var(--text-primary);
  text-align: left;
  transition: background-color 0.15s ease;

  &:hover,
  &.is-open {
    background-color: var(--bg-tertiary);
  }
}

.doctors-profile-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-full);
  background-color: var(--bg-tertiary);
  color: var(--text-secondary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-profile-copy {
  flex: 1;
  min-width: 0;
}

.doctors-profile-name {
  color: var(--text-primary);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-profile-meta {
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-xs;
}

.doctors-profile-more {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  color: var(--text-tertiary);
}

.doctors-profile-menu {
  position: absolute;
  right: 12px;
  bottom: calc(100% - 4px);
  left: 12px;
  z-index: 20;
  padding: 6px 0;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-lg);
  @include m.raised-surface;
}

.doctors-profile-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  background-color: transparent;
  color: var(--text-primary);
  font-weight: 500;
  text-align: left;
  @include m.text-sm;

  svg {
    flex-shrink: 0;
    color: var(--text-tertiary);
  }

  &:hover {
    background-color: var(--bg-tertiary);
  }
}

.doctors-profile-menu-divider {
  height: 1px;
  margin: 4px 8px;
  background-color: var(--bg-quaternary);
}
</style>
