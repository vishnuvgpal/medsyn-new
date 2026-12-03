<script setup lang="ts">
import { useReloadConfirmation } from '@/composables/useReloadConfirmation'

import { onMounted, onUnmounted, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'

import DoctorsTranscribeHost from '@/components/medask-doctors/patients/DoctorsTranscribeHost.vue'
import DoctorsConfirmDialog from '@/components/medask-doctors/shared/DoctorsConfirmDialog.vue'
import DoctorsConnectionBanner from '@/components/medask-doctors/shared/DoctorsConnectionBanner.vue'
import DoctorsSearchModal from '@/components/medask-doctors/shared/DoctorsSearchModal.vue'
import DoctorsToastHost from '@/components/medask-doctors/shared/DoctorsToastHost.vue'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsTranscribeStore } from '@/stores/medaskDoctorsTranscribe'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

useReloadConfirmation()

const authStore = useMedaskDoctorsAuthStore()
const uiStore = useMedaskDoctorsUiStore()
const route = useRoute()
const router = useRouter()
const { isMobileSidebarOpen, isSearchOpen, confirmDialog } =
  storeToRefs(uiStore)

function redirectTarget(): string | null {
  const requiresDoctorSession: boolean =
    route.meta.requiresDoctorSession === true
  const requiresCompletedProfile: boolean =
    route.meta.requiresCompletedProfile === true
  const requiresAccessGrant: boolean = route.meta.requiresAccessGrant === true
  const unauthOnly: boolean = route.meta.unauthOnly === true

  if (requiresDoctorSession && !authStore.isSignedIn) {
    return '/login'
  }

  if (
    unauthOnly &&
    authStore.isSignedIn &&
    route.name !== 'doctors-reset-password'
  ) {
    return authStore.nextRouteAfterSignIn()
  }

  if (requiresCompletedProfile && !authStore.profileCompleted) {
    return '/profile'
  }

  if (requiresAccessGrant && !authStore.accessGranted) {
    return '/coupon'
  }

  return null
}

async function applyRouteGate(): Promise<void> {
  const redirect: string | null = redirectTarget()
  if (!redirect || redirect === route.path) {
    return
  }

  await router.replace(redirect)
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape') {
    return
  }

  if (confirmDialog.value) {
    uiStore.closeConfirmDialog()
    return
  }

  if (isSearchOpen.value) {
    uiStore.closeSearch()
    return
  }

  if (isMobileSidebarOpen.value) {
    uiStore.closeMobileSidebar()
  }
}

watch(
  () => route.fullPath,
  async (): Promise<void> => {
    uiStore.closeMobileSidebar()
    await applyRouteGate()
  },
)

// Redirect to login immediately when the session is cleared (sign-out, token
// expiry from the API client) without waiting for the next route change.
watch(
  () => authStore.isSignedIn,
  async (isNowSignedIn: boolean, wasSignedIn: boolean): Promise<void> => {
    if (wasSignedIn && !isNowSignedIn) {
      // Nothing about a patient, and no recording, outlives the session.
      if (MEDASK_DOCTORS_FLAGS.patientManagement) {
        useMedaskDoctorsTranscribeStore().discard()
        useMedaskDoctorsPatientsStore().reset()
      }
      await router.replace({ name: 'doctors-sign-in' })
    }
  },
)

watch(isMobileSidebarOpen, (value: boolean): void => {
  if (value) {
    document.body.style.overflow = 'hidden'
    return
  }

  document.body.style.overflow = ''
})

onMounted(async (): Promise<void> => {
  window.addEventListener('keydown', handleEscape)
  await authStore.hydrate()
  await applyRouteGate()
})

onUnmounted((): void => {
  window.removeEventListener('keydown', handleEscape)
  document.body.style.overflow = ''
})
</script>

<template>
  <RouterView />
  <DoctorsConnectionBanner />
  <DoctorsToastHost />
  <DoctorsConfirmDialog />
  <DoctorsSearchModal />
  <DoctorsTranscribeHost v-if="MEDASK_DOCTORS_FLAGS.patientManagement" />
</template>
