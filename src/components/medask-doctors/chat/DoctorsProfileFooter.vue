<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import type { DoctorSidebarSummary } from '@/types/medaskDoctors'

const props = defineProps<{
  summary: DoctorSidebarSummary | null
}>()

const authStore = useMedaskDoctorsAuthStore()
const menuOpen = ref<boolean>(false)
const router = useRouter()

async function handleSignOut(): Promise<void> {
  menuOpen.value = false
  await authStore.signOut()
  // Navigation is handled by the isSignedIn watcher in DoctorsRouteGate.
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
      @click="menuOpen = !menuOpen"
    >
      <div class="doctors-profile-avatar">{{ props.summary?.initials ?? 'PS' }}</div>
      <div class="doctors-profile-copy">
        <div class="doctors-profile-name">{{ props.summary?.doctor_name ?? 'Dr. Priya Sharma' }}</div>
        <div class="doctors-profile-meta">{{ props.summary?.specialty_label ?? 'Cardiology' }} · {{ props.summary?.location_label ?? 'Mumbai' }}</div>
      </div>
      <DoctorsIcon name="more-vertical" :size="14" />
    </button>

    <div v-if="menuOpen" class="doctors-profile-menu" role="menu">
      <button
        v-if="MEDASK_DOCTORS_FLAGS.settings"
        type="button"
        class="doctors-profile-menu-item"
        role="menuitem"
        @click="handleAccountSettings"
      >
        <span>Account settings</span>
      </button>
      <button
        type="button"
        class="doctors-profile-menu-item"
        role="menuitem"
        @click="handleSignOut"
      >
        <span>Log out</span>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-profile-footer {
  position: relative;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.doctors-profile-trigger {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.875rem 1rem;
  border: 0;
  background-color: transparent;
  color: #fff;
  text-align: left;

  &.is-open,
  &:hover {
    background-color: rgba(255, 255, 255, 0.08);
  }
}

.doctors-profile-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.125rem;
  height: 2.125rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #2ba8a0, #1f8f87);
  font-size: 0.75rem;
  font-weight: 700;
}

.doctors-profile-copy {
  flex: 1;
  min-width: 0;
}

.doctors-profile-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.84375rem;
  font-weight: 600;
}

.doctors-profile-meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 0.125rem;
  font-size: 0.71875rem;
  color: rgba(255, 255, 255, 0.55);
}

.doctors-profile-menu {
  position: absolute;
  right: 0.75rem;
  bottom: calc(100% + 0.25rem);
  z-index: 20;
  min-width: 12rem;
  padding: 0.375rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  background-color: #fff;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
}

.doctors-profile-menu-item {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 0;
  border-radius: 0.625rem;
  background-color: transparent;
  color: var(--medask-ink-800);
  font-size: 0.8125rem;
  font-weight: 500;
  text-align: left;

  &:hover {
    background-color: var(--medask-ink-100);
  }
}
</style>
