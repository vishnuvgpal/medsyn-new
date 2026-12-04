<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'

import DoctorsTranscribeButton from '@/components/medask-doctors/patients/DoctorsTranscribeButton.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsPatient, DoctorsPatientChat } from '@/types/medaskDoctorsPatients'

// The patient pop-up. It opens when the doctor picks a patient in the menu or
// in "Search patients", and is the quick route to that patient's chats:
//   header   the patient, with "Open record" to the full patient page
//   list     that patient's chats, scrolling inside the pop-up
//   footer   "Transcribe a consultation" and "New chat", side by side, fixed at the bottom.
//            New chat is the filled one; transcribing is the other everyday action.
// On a phone it rises from the bottom of the screen. On a wide screen it is a
// centred pop-up. The menu behind it never changes height.
const uiStore = useMedaskDoctorsUiStore()
const patientsStore = useMedaskDoctorsPatientsStore()
const route = useRoute()
const router = useRouter()
const { patientSheetPatientId: patientId } = storeToRefs(uiStore)

const patient = ref<DoctorsPatient | null>(null)
const loadState = ref<'loading' | 'loaded' | 'failed'>('loading')
const isStartingChat = ref<boolean>(false)
let loadRevision: number = 0

const chats = computed<DoctorsPatientChat[]>((): DoctorsPatientChat[] => patient.value?.chats ?? [])

async function load(id: string): Promise<void> {
  loadRevision += 1
  const revision: number = loadRevision
  // Show what the list already knows straight away; the full record follows.
  patient.value =
    patientsStore.patients.find((item: DoctorsPatient): boolean => item.id === id) ?? null
  loadState.value = patient.value ? 'loaded' : 'loading'
  try {
    const fresh: DoctorsPatient = await medaskDoctorsApiClient.patients.get(id)
    if (revision !== loadRevision) return
    patient.value = fresh
    loadState.value = 'loaded'
  } catch {
    if (revision !== loadRevision) return
    if (!patient.value) loadState.value = 'failed'
  }
}

watch(
  patientId,
  (id: string | null): void => {
    if (id) void load(id)
  },
  { immediate: true },
)

function close(): void {
  uiStore.closePatientSheet()
}

// It closes when the doctor moves to another screen.
watch((): string => route.path, close)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && patientId.value) close()
}

onMounted((): void => {
  document.addEventListener('keydown', onKeydown)
})

onUnmounted((): void => {
  document.removeEventListener('keydown', onKeydown)
})

function chatPath(chat: DoctorsPatientChat): string {
  return `/patients/${patientId.value}/chat/${chat.id}`
}

async function openChat(chat: DoctorsPatientChat): Promise<void> {
  const path: string = chatPath(chat)
  close()
  await router.push(path)
}

async function openRecord(): Promise<void> {
  const id: string | null = patientId.value
  close()
  if (id) await router.push(`/patients/${id}`)
}

async function startChat(): Promise<void> {
  const id: string | null = patientId.value
  if (!id || isStartingChat.value) {
    return
  }
  isStartingChat.value = true
  try {
    const conversationId: string = await patientsStore.createChat({ patientId: id })
    close()
    await router.push(`/patients/${id}/chat/${conversationId}`)
  } catch {
    uiStore.showToast({ message: 'A new chat could not be started. Try again.', tone: 'error' })
  } finally {
    isStartingChat.value = false
  }
}
</script>

<template>
  <div v-if="patientId" class="doctors-patient-sheet-root">
    <div class="doctors-patient-sheet-backdrop" aria-hidden="true" @click="close" />
    <div
      class="doctors-patient-sheet"
      role="dialog"
      aria-modal="true"
      :aria-label="patient ? `${patient.name}: chats` : 'Patient chats'"
    >
      <div class="doctors-patient-sheet-handle" aria-hidden="true" />

      <div class="doctors-patient-sheet-head">
        <template v-if="patient">
          <div class="doctors-patient-sheet-initials">{{ patient.initials }}</div>
          <div class="doctors-patient-sheet-copy">
            <div class="doctors-patient-sheet-name">{{ patient.name }}</div>
            <div class="doctors-patient-sheet-summary">{{ patient.oneLineSummary }}</div>
          </div>
          <button type="button" class="doctors-patient-sheet-record" @click="openRecord">
            Open record
            <DoctorsIcon name="arrow-right" :size="13" />
          </button>
        </template>
        <div v-else class="doctors-patient-sheet-copy">
          <div class="doctors-patient-sheet-name">Patient</div>
        </div>
        <button type="button" class="doctors-patient-sheet-close" aria-label="Close" @click="close">
          <DoctorsIcon name="close" :size="15" />
        </button>
      </div>

      <div v-if="loadState === 'loading'" class="doctors-patient-sheet-status" role="status">
        <DoctorsSpinner :size="14" />
        Loading chats…
      </div>
      <div v-else-if="loadState === 'failed'" class="doctors-patient-sheet-empty" role="alert">
        <p class="doctors-patient-sheet-empty-title">This patient could not be loaded</p>
        <p class="doctors-patient-sheet-empty-copy">Check your connection and try again.</p>
        <button type="button" class="doctors-patient-sheet-retry" @click="patientId && load(patientId)">Retry</button>
      </div>
      <template v-else>
        <div class="doctors-patient-sheet-count">Chats · {{ chats.length }}</div>
        <div class="doctors-patient-sheet-list">
          <div v-if="chats.length === 0" class="doctors-patient-sheet-empty">
            <p class="doctors-patient-sheet-empty-title">No chats yet</p>
            <p class="doctors-patient-sheet-empty-copy">
              Start a chat to ask about this patient. Answers use their details and reports.
            </p>
          </div>
          <button
            v-for="chat in chats"
            v-else
            :key="chat.id"
            type="button"
            class="doctors-patient-sheet-chat"
            :class="{ 'is-active': route.path === chatPath(chat) }"
            @click="openChat(chat)"
          >
            <span class="doctors-patient-sheet-chat-title">{{ chat.title }}</span>
            <span class="doctors-patient-sheet-chat-time">{{ chat.timeLabel }}</span>
          </button>
        </div>
      </template>

      <div class="doctors-patient-sheet-foot">
        <!-- The recording panel is global, so the pop-up closes and the recording carries on over any screen. -->
        <DoctorsTranscribeButton
          v-if="patient"
          class="doctors-patient-sheet-transcribe"
          :patient-id="patient.id"
          source="patient"
          :label="patient.name"
          variant="outline"
          size="lg"
          is-short
          @click="close"
        />
        <button
          type="button"
          class="doctors-patient-sheet-new"
          :disabled="isStartingChat || loadState === 'failed'"
          @click="startChat"
        >
          <DoctorsIcon name="plus" :size="14" />
          New chat
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-patient-sheet-backdrop {
  @include m.overlay;
  z-index: 1160;
}

// Wide screens: a centred pop-up.
.doctors-patient-sheet {
  position: fixed;
  top: 50%;
  left: 50%;
  z-index: 1161;
  display: flex;
  flex-direction: column;
  width: 460px;
  max-height: min(560px, 80vh);
  overflow: hidden;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  @include m.raised-surface;
  transform: translate(-50%, -50%);
}

.doctors-patient-sheet-handle {
  display: none;
}

.doctors-patient-sheet-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
  padding: 16px 20px 14px;
  border-bottom: 1px solid var(--border-secondary);
}

.doctors-patient-sheet-initials {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-patient-sheet-copy {
  flex: 1;
  min-width: 0;
}

.doctors-patient-sheet-name,
.doctors-patient-sheet-summary {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-patient-sheet-name {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-patient-sheet-summary {
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-patient-sheet-record {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-link);
  font-weight: 600;
  white-space: nowrap;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    text-decoration: underline;
  }
}

.doctors-patient-sheet-close {
  @include m.button-icon(32px);
  flex-shrink: 0;
}

.doctors-patient-sheet-count {
  flex-shrink: 0;
  padding: 12px 20px 4px;
  color: var(--text-tertiary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  @include m.text-xs;
}

.doctors-patient-sheet-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.doctors-patient-sheet-chat {
  display: block;
  width: 100%;
  padding: 10px 20px;
  border: 0;
  border-bottom: 1px solid var(--border-tertiary);
  background-color: transparent;
  text-align: left;
  transition: background-color 0.15s ease;

  &:hover,
  &.is-active {
    background-color: var(--bg-secondary);
  }

  &:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }
}

.doctors-patient-sheet-chat-title {
  display: block;
  color: var(--text-primary);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-patient-sheet-chat-time {
  display: block;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-patient-sheet-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 32px 20px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-patient-sheet-empty {
  padding: 32px 20px;
  text-align: center;
}

.doctors-patient-sheet-empty-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-patient-sheet-empty-copy {
  margin: 4px 0 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-patient-sheet-retry {
  @include m.button-secondary;
  margin-top: 16px;
}

.doctors-patient-sheet-foot {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-patient-sheet-new,
.doctors-patient-sheet-transcribe {
  flex: 1 1 0;
  min-width: 0;
}

.doctors-patient-sheet-new {
  @include m.button-primary;
  height: 44px;
}

// Phones: it rises from the bottom, with a grab handle and no close button.
@include m.below-md {
  .doctors-patient-sheet {
    top: auto;
    right: 0;
    bottom: 0;
    left: 0;
    width: auto;
    max-height: 72vh;
    border-radius: 24px 24px 0 0;
    transform: none;
  }

  .doctors-patient-sheet-handle {
    display: block;
    flex-shrink: 0;
    width: 40px;
    height: 4px;
    margin: 10px auto 0;
    border-radius: var(--radius-full);
    background-color: var(--bg-quaternary);
  }

  .doctors-patient-sheet-head {
    padding: 12px 16px 14px;
  }

  .doctors-patient-sheet-close {
    display: none;
  }

  .doctors-patient-sheet-count {
    padding-inline: 16px;
  }

  .doctors-patient-sheet-chat {
    padding-inline: 16px;
  }

  .doctors-patient-sheet-foot {
    padding-inline: 16px;
  }
}
</style>
