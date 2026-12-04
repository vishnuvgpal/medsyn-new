<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'

import { useMedaskDoctorsConversationHistory } from '@/composables/useMedaskDoctorsConversationHistory'
import DoctorsProfileFooter from '@/components/medask-doctors/chat/DoctorsProfileFooter.vue'
import DoctorsSidebarChatItem from '@/components/medask-doctors/chat/DoctorsSidebarChatItem.vue'
import DoctorsUsageCard from '@/components/medask-doctors/chat/DoctorsUsageCard.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsConversationSummary } from '@/types/medaskDoctors'
import type { DoctorsPatient } from '@/types/medaskDoctorsPatients'

const props = defineProps<{
  activeConversationId?: string
}>()

const authStore = useMedaskDoctorsAuthStore()
const chatStore = useMedaskDoctorsChatStore()
const uiStore = useMedaskDoctorsUiStore()
const router = useRouter()
const { isHydrated, isSignedIn } = storeToRefs(authStore)
const patientsStore = useMedaskDoctorsPatientsStore()
const route = useRoute()
const { usage, conversations } = storeToRefs(chatStore)
// The Evidence section never lists a patient chat.
const evidenceConversations = computed<DoctorsConversationSummary[]>((): DoctorsConversationSummary[] =>
  conversations.value.filter(
    (conversation: DoctorsConversationSummary): boolean =>
      !conversation.is_patient_scoped && !patientsStore.isPatientChat(conversation.id),
  ),
)
const { groups } = useMedaskDoctorsConversationHistory({ conversations: evidenceConversations })

/**
 * How many recent patients the menu shows: the most recently opened, never
 * more. The rest are behind "See all" and "Search patients".
 */
const RECENT_PATIENTS: number = 5
const RECENT_PATIENTS_PHONE: number = 3
const recentPatients = computed<DoctorsPatient[]>((): DoctorsPatient[] =>
  patientsStore.patients.slice(0, RECENT_PATIENTS),
)
/** The patient whose record or chat is on screen, highlighted in the Patients section. */
const openPatientId = computed<string>((): string =>
  typeof route.params.patient_id === 'string' ? route.params.patient_id : '',
)
const historyHeadingId: string = useId()
let hasStartedSidebarLoad: boolean = false
// True until the first history load finishes, so the list can show placeholder bars.
const isHistoryLoading = ref<boolean>(chatStore.conversations.length === 0)

// On a hard refresh the sidebar mounts before DoctorsRouteGate has restored the
// access token from the HttpOnly refresh cookie. Wait for that hydration to
// finish; otherwise these three protected requests race ahead without a Bearer
// token and each returns 401.
watch(
  [isHydrated, isSignedIn],
  async ([hydrated, signedIn]: [boolean, boolean]): Promise<void> => {
    if (
      hydrated &&
      signedIn &&
      MEDASK_DOCTORS_FLAGS.patientManagement &&
      patientsStore.listState === 'idle'
    ) {
      void patientsStore.loadPatients()
    }
    if (
      !hydrated ||
      !signedIn ||
      hasStartedSidebarLoad ||
      chatStore.conversations.length > 0
    ) {
      return
    }

    hasStartedSidebarLoad = true
    try {
      await chatStore.loadSidebar()
    } finally {
      isHistoryLoading.value = false
    }
  },
  { immediate: true },
)

async function handleNewChat(): Promise<void> {
  chatStore.clearActiveConversation()
  await router.push('/chat')
  uiStore.closeMobileSidebar()
}

async function handleSelectConversation(conversationId: string): Promise<void> {
  await router.push(`/chat/${conversationId}`)
  uiStore.closeMobileSidebar()
}

async function handleRenameConversation(params: {
  conversationId: string
  title: string
}): Promise<void> {
  await chatStore.renameConversation({
    conversationId: params.conversationId,
    title: params.title,
  })
  uiStore.showToast({ message: 'Chat renamed' })
}

function handleDeleteConversation(
  conversation: DoctorsConversationSummary,
): void {
  uiStore.openConfirmDialog({
    title: 'Delete this chat?',
    body: `You're about to delete ${conversation.title}. This is permanent and cannot be undone.`,
    confirm_label: 'Delete chat',
    cancel_label: 'Cancel',
    danger: true,
    on_confirm: async (): Promise<void> => {
      await chatStore.deleteConversation({ conversationId: conversation.id })
      uiStore.showToast({ message: 'Chat deleted' })
      if (props.activeConversationId === conversation.id) {
        await router.push('/chat')
      }
    },
  })
}

function handleOpenPatient(patientId: string): void {
  uiStore.openPatientSheet({ patientId })
  uiStore.closeMobileSidebar()
}

async function handleNewPatient(): Promise<void> {
  await router.push('/patients/new')
  uiStore.closeMobileSidebar()
}

async function handleSeeAllPatients(): Promise<void> {
  await router.push('/patients')
  uiStore.closeMobileSidebar()
}

function handleSearchPatients(): void {
  uiStore.openSearch({ mode: 'patients' })
}

function handleSearchEvidence(): void {
  uiStore.openSearch({ mode: 'evidence' })
}
</script>

<template>
  <aside
    class="doctors-sidebar doctors-sidebar-gradient doctors-brand-noise"
    :class="{ 'is-open': uiStore.isMobileSidebarOpen, 'is-collapsed': uiStore.isSidebarCollapsed }"
  >
    <div class="doctors-sidebar-overlay-close">
      <button
        type="button"
        aria-label="Close navigation"
        @click="uiStore.closeMobileSidebar()"
      >
        <DoctorsIcon name="close" :size="16" />
      </button>
    </div>
    <div class="doctors-sidebar-logo-card">
      <DoctorsLogo :height="28" />
      <!-- Wide screens: fold the menu to a strip of icons. Phones open it over the page instead. -->
      <button
        type="button"
        class="doctors-sidebar-fold"
        aria-label="Collapse menu"
        title="Collapse menu"
        @click="uiStore.toggleSidebarCollapsed()"
      >
        <DoctorsIcon name="sidebar" :size="16" />
      </button>
    </div>

    <!--
      The folded menu (wide screens only): the same actions as icons, so
      search and "new" are one click away even when the menu is narrow.
    -->
    <nav class="doctors-sidebar-rail" aria-label="Menu">
      <button
        type="button"
        class="doctors-sidebar-rail-button is-expand"
        aria-label="Expand menu"
        title="Expand menu"
        @click="uiStore.toggleSidebarCollapsed()"
      >
        <span class="doctors-sidebar-rail-mark"><DoctorsLogo variant="mark" :height="22" /></span>
        <span class="doctors-sidebar-rail-expand-icon"><DoctorsIcon name="sidebar" :size="16" /></span>
      </button>
      <template v-if="MEDASK_DOCTORS_FLAGS.patientManagement">
        <span class="doctors-sidebar-rail-label">Patients</span>
        <button type="button" class="doctors-sidebar-rail-button is-new" aria-label="New patient" title="New patient" @click="handleNewPatient">
          <DoctorsIcon name="plus" :size="16" />
        </button>
        <button type="button" class="doctors-sidebar-rail-button" aria-label="Search patients" title="Search patients" @click="handleSearchPatients">
          <DoctorsIcon name="search" :size="16" />
        </button>
        <button type="button" class="doctors-sidebar-rail-button" aria-label="All patients" title="All patients" @click="handleSeeAllPatients">
          <DoctorsIcon name="users" :size="16" />
        </button>
      </template>
      <span class="doctors-sidebar-rail-label">Evidence</span>
      <button type="button" class="doctors-sidebar-rail-button is-new" aria-label="New evidence chat" title="New evidence chat" @click="handleNewChat">
        <DoctorsIcon name="plus" :size="16" />
      </button>
      <button type="button" class="doctors-sidebar-rail-button" aria-label="Search evidence" title="Search evidence" @click="handleSearchEvidence">
        <DoctorsIcon name="search" :size="16" />
      </button>
      <span class="doctors-sidebar-rail-spacer" />
      <span
        class="doctors-sidebar-rail-avatar"
        :title="chatStore.sidebarSummary?.doctor_name ?? ''"
      >{{ chatStore.sidebarSummary?.initials ?? 'PS' }}</span>
    </nav>
    <!--
      Both sections scroll together as one panel, as in Claude's menu, so a
      long chat history is not squeezed into a small box. The logo stays at
      the top and usage and the profile stay at the bottom.
    -->
    <div class="doctors-sidebar-scroll">
      <!--
        Navigation only, in two sections that look the same on every screen.
        Patients lists patients, never chats. Evidence lists evidence chats,
        never a patient chat. The "new" rows are outlined, not filled: the one
        filled button on a screen sits in the page itself. With the patient layer
        switched off, the Patients section is left out and nothing else moves.
      -->
      <nav
        v-if="MEDASK_DOCTORS_FLAGS.patientManagement"
        class="doctors-sidebar-section doctors-sidebar-patients"
        aria-label="Patients"
      >
        <div class="doctors-sidebar-section-head">
          <!-- Folds the patient list only. Search and New patient always stay. -->
          <button
            type="button"
            class="doctors-sidebar-section-toggle"
            :aria-expanded="!uiStore.isPatientsSectionCollapsed"
            @click="uiStore.toggleMenuSection('patients')"
          >
            <span class="doctors-sidebar-section-label">Patients</span>
            <DoctorsIcon name="chevron-down" :size="12" class="doctors-sidebar-section-chevron" />
          </button>
          <button type="button" class="doctors-sidebar-see-all" @click="handleSeeAllPatients">See all</button>
        </div>
        <button type="button" class="doctors-sidebar-search" @click="handleSearchPatients">
          <DoctorsIcon name="search" :size="14" />
          <span>Search patients</span>
        </button>
        <button type="button" class="doctors-sidebar-quiet-row doctors-sidebar-new-patient" @click="handleNewPatient">
          <span class="doctors-sidebar-quiet-plus"><DoctorsIcon name="plus" :size="12" /></span>
          New patient
        </button>
        <!--
          Recent is a short, fixed slice: the 5 patients the doctor opened most
          recently (3 on a phone). It never grows or scrolls. Every other patient
          is reached through "See all" or "Search patients".
        -->
        <p
          v-if="!uiStore.isPatientsSectionCollapsed && recentPatients.length > 0"
          class="doctors-sidebar-list-label doctors-sidebar-recent-label"
        >
          Recent
        </p>
        <button
          v-for="(patient, index) in uiStore.isPatientsSectionCollapsed ? [] : recentPatients"
          :key="patient.id"
          type="button"
          class="doctors-sidebar-patient"
          :class="{ 'is-active': patient.id === openPatientId, 'is-wide-only': index >= RECENT_PATIENTS_PHONE }"
          :aria-current="patient.id === openPatientId ? 'true' : undefined"
          @click="handleOpenPatient(patient.id)"
        >
          <span class="doctors-sidebar-patient-initials">{{ patient.initials }}</span>
          <span class="doctors-sidebar-patient-copy">
            <span class="doctors-sidebar-patient-name">{{ patient.name }}</span>
            <span class="doctors-sidebar-patient-summary">{{ patient.oneLineSummary }}</span>
          </span>
        </button>
      </nav>
      <nav class="doctors-sidebar-section doctors-sidebar-evidence" aria-label="Evidence">
        <div class="doctors-sidebar-section-head">
          <!-- Folds the chat list only. Search and New evidence chat always stay. -->
          <button
            type="button"
            class="doctors-sidebar-section-toggle"
            :aria-expanded="!uiStore.isEvidenceSectionCollapsed"
            @click="uiStore.toggleMenuSection('evidence')"
          >
            <span class="doctors-sidebar-section-label">Evidence</span>
            <DoctorsIcon name="chevron-down" :size="12" class="doctors-sidebar-section-chevron" />
          </button>
        </div>
        <button
          type="button"
          class="doctors-sidebar-search doctors-sidebar-icon-action"
          aria-label="Search evidence"
          @click="handleSearchEvidence"
        >
          <DoctorsIcon name="search" :size="14" />
          <span>Search evidence</span>
        </button>
        <button type="button" class="doctors-sidebar-quiet-row doctors-sidebar-new-chat" @click="handleNewChat">
          <span class="doctors-sidebar-quiet-plus"><DoctorsIcon name="plus" :size="12" /></span>
          New evidence chat
        </button>
      </nav>
      <!-- Keeps usage and the profile at the bottom while the chat list is folded. -->
      <div v-if="uiStore.isEvidenceSectionCollapsed" class="doctors-sidebar-list-folded" />
      <div
        v-else
        class="doctors-sidebar-list"
        tabindex="0"
        role="region"
        aria-label="Conversation history"
      >
        <section
          v-for="group in groups"
          :key="group.id"
          :aria-labelledby="`${historyHeadingId}-${group.id}`"
          class="doctors-sidebar-history-group"
        >
          <h2
            :id="`${historyHeadingId}-${group.id}`"
            class="doctors-sidebar-list-label"
          >
            {{ group.label }}
          </h2>
          <DoctorsSidebarChatItem
            v-for="row in group.rows"
            :key="row.conversation.id"
            :conversation="row.conversation"
            :history-date="row.historyDate"
            :active="row.conversation.id === props.activeConversationId"
            :is-awaiting-answer="
              chatStore.isConversationAwaitingAnswer({
                conversationId: row.conversation.id,
              })
            "
            @select="handleSelectConversation(row.conversation.id)"
            @rename="
              handleRenameConversation({
                conversationId: row.conversation.id,
                title: $event,
              })
            "
            @delete="handleDeleteConversation(row.conversation)"
          />
        </section>

        <div
          v-if="groups.length === 0 && isHistoryLoading"
          class="doctors-sidebar-history-loading"
          role="status"
          aria-label="Loading your chats"
        >
          <span class="doctors-sidebar-skeleton is-label" />
          <span
            v-for="width in [92, 78, 86, 64, 80]"
            :key="width"
            class="doctors-sidebar-skeleton"
            :style="{ width: `${width}%` }"
          />
        </div>
        <div v-else-if="groups.length === 0" class="doctors-sidebar-history-empty">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <p class="doctors-sidebar-history-empty-title">No evidence chats yet</p>
          <p class="doctors-sidebar-history-empty-copy">
            Your questions and answers appear here, so you can come back to them.
          </p>
        </div>
      </div>
    </div>
    <DoctorsUsageCard :usage="usage" />
    <DoctorsProfileFooter :summary="chatStore.sidebarSummary" />
  </aside>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-sidebar {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100vh;
  height: 100dvh;
  border-right: 1px solid var(--border-secondary);
  background-color: var(--bg-secondary);
  @include m.on-grey-surface;
  color: var(--text-primary);
  overflow: hidden;
}

/* Thin, quiet scrollbars that take the text colour, so they read on the menu
   surface in light and dark. Include the short-height escape and account-menu scrollers. */
.doctors-sidebar,
.doctors-sidebar-list,
.doctors-sidebar-scroll,
:deep(.doctors-profile-menu) {
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--text-quaternary) 32%, transparent) transparent;

  &::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  &::-webkit-scrollbar-track,
  &::-webkit-scrollbar-corner {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    border: 2px solid transparent;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--text-quaternary) 32%, transparent);
    background-clip: padding-box;
  }

  &:hover,
  &:focus-within {
    scrollbar-color: color-mix(in srgb, var(--text-quaternary) 60%, transparent) transparent;

    &::-webkit-scrollbar-thumb {
      background-color: color-mix(in srgb, var(--text-quaternary) 60%, transparent);
    }
  }
}

/* Respect the user's high-contrast palette and native scrollbar sizing. */
@media (forced-colors: active) {
  .doctors-sidebar,
  .doctors-sidebar-list,
  .doctors-sidebar-scroll,
  :deep(.doctors-profile-menu) {
    &,
    &:hover,
    &:focus-within {
      scrollbar-width: auto;
      scrollbar-color: auto;

      &::-webkit-scrollbar,
      &::-webkit-scrollbar-track,
      &::-webkit-scrollbar-corner,
      &::-webkit-scrollbar-thumb {
        all: revert;
      }
    }
  }
}

.doctors-sidebar-list:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -2px;
}

.doctors-sidebar--viewport-bounded {
  min-height: 0;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;

  .doctors-sidebar-logo-card,
  .doctors-sidebar-actions,
  .doctors-sidebar-nav,
  .doctors-sidebar-link-row {
    flex-shrink: 0;
  }

  .doctors-sidebar-scroll {
    flex: 1 1 0;
    min-height: 4rem;
    overflow-y: auto;
    overflow-x: hidden;
  }

  :deep(.doctors-usage-card),
  :deep(.doctors-profile-footer) {
    flex-shrink: 0;
  }

  /* In-flow account actions stay reachable inside the sidebar escape scroller. */
  :deep(.doctors-profile-menu) {
    position: static;
    min-width: 0;
    margin: 0.25rem 0.75rem;
    max-height: 12rem;
    overflow-wrap: anywhere;
    overflow-y: auto;
    overflow-x: hidden;
  }
}

.doctors-sidebar-overlay-close {
  display: none;
}

.doctors-sidebar-logo-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 20px 14px 16px 20px;
}

.doctors-sidebar-fold {
  @include m.button-icon(32px);
  border: 0;
  color: var(--text-tertiary);
}

// A section name that folds its list, as in Claude's menu.
.doctors-sidebar-section-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: -2px -6px;
  padding: 2px 6px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-tertiary);
  @include m.focus-visible-ring;

  &:hover {
    background-color: var(--bg-tertiary);
    color: var(--text-secondary);

    .doctors-sidebar-section-label {
      color: var(--text-secondary);
    }
  }

  &[aria-expanded='false'] .doctors-sidebar-section-chevron {
    transform: rotate(-90deg);
  }
}

.doctors-sidebar-section-chevron {
  transition: transform 0.15s ease;
}

.doctors-sidebar-recent-label {
  padding: 8px 10px 2px;
}

.doctors-sidebar-list-folded {
  flex: 1;
  min-height: 12px;
}

// ── The folded menu ────────────────────────────────────────────────
.doctors-sidebar-rail {
  display: none;
}

@include m.from-md {
  .doctors-sidebar.is-collapsed {
    > :not(.doctors-sidebar-rail) {
      display: none;
    }

    .doctors-sidebar-rail {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 16px 0 14px;
    }
  }
}

.doctors-sidebar-rail-button {
  @include m.button-icon(36px);
  border: 0;
  color: var(--text-secondary);

  &:hover {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
  }

  // The "new" actions keep the filled plus of the open menu.
  &.is-new {
    border-radius: var(--radius-full);
    width: 28px;
    height: 28px;
    margin: 4px 0;
    background-color: var(--button-primary-bg);
    color: var(--button-primary-fg);

    &:hover {
      background-color: var(--button-primary-bg_hover);
      color: var(--button-primary-fg);
    }
  }

  &.is-expand {
    position: relative;
    margin-bottom: 10px;

    .doctors-sidebar-rail-expand-icon {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
    }

    // Logo at rest; the expand icon on hover, as in Claude.
    &:hover,
    &:focus-visible {
      .doctors-sidebar-rail-mark {
        opacity: 0;
      }

      .doctors-sidebar-rail-expand-icon {
        opacity: 1;
      }
    }
  }
}

.doctors-sidebar-rail-mark {
  display: flex;
}

.doctors-sidebar-rail-label {
  margin-top: 10px;
  color: var(--text-quaternary);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.doctors-sidebar-rail-spacer {
  flex: 1;
}

.doctors-sidebar-rail-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-full);
  background-color: var(--bg-tertiary);
  color: var(--text-secondary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-sidebar-section {
  flex-shrink: 0;
  padding: 0 12px 4px;
}

.doctors-sidebar-evidence {
  padding-top: 8px;
  padding-bottom: 0;
}

.doctors-sidebar-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px 6px;
}

.doctors-sidebar-section-label {
  color: var(--text-tertiary);
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  @include m.text-xs;
}

.doctors-sidebar-see-all {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-link);
  font-weight: 600;
  @include m.text-xs;
  @include m.focus-visible-ring;

  &:hover {
    text-decoration: underline;
  }
}

.doctors-sidebar-search {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 36px;
  margin-bottom: 4px;
  padding: 0 10px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-tertiary);
  text-align: left;
  transition: border-color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  svg {
    flex-shrink: 0;
    color: var(--text-quaternary);
  }

  &:hover {
    border-color: var(--border-primary);
  }
}

// The "new" row of a section. It reads as a button (outline, primary text, a
// filled plus) so it stands out from the search field above it, but it is not
// a filled button: the one filled button on a screen sits in the page itself.
.doctors-sidebar-quiet-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 38px;
  margin-top: 4px;
  padding: 0 10px;
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xs);
  color: var(--text-primary);
  font-weight: 600;
  text-align: left;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    border-color: var(--button-primary-bg);
    background-color: var(--bg-secondary);
  }
}

.doctors-sidebar-quiet-plus {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: var(--radius-full);
  background-color: var(--button-primary-bg);
  color: var(--button-primary-fg);
}

.doctors-sidebar-patient {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px 10px;
  border: 0;
  border-radius: var(--radius-md);
  background-color: transparent;
  text-align: left;
  transition: background-color 0.15s ease;
  @include m.focus-visible-ring;

  &:hover {
    background-color: var(--bg-tertiary);
  }

  &.is-active {
    background-color: var(--bg-primary);
    box-shadow: inset 0 0 0 1px var(--border-secondary);
  }
}

.doctors-sidebar-patient-initials {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-sidebar-patient-copy {
  flex: 1;
  min-width: 0;
}

.doctors-sidebar-patient-name,
.doctors-sidebar-patient-summary {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-sidebar-patient-name {
  color: var(--text-primary);
  font-weight: 500;
  @include m.text-sm;
}

.doctors-sidebar-patient-summary {
  color: var(--text-tertiary);
  @include m.text-xs;
}

// The one scrolling area of the menu: both sections and the chat history.
.doctors-sidebar-scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

.doctors-sidebar-list {
  padding: 4px 12px 12px;
}

.doctors-sidebar-history-group {
  margin-bottom: 16px;
}

.doctors-sidebar-list-label {
  margin: 0;
  padding: 4px 10px 6px;
  color: var(--text-tertiary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-sidebar-history-loading {
  display: flex;
  flex-direction: column;
  padding: 4px 10px 0;
}

.doctors-sidebar-skeleton {
  display: block;
  height: 16px;
  margin-bottom: 14px;
  @include m.skeleton;

  &.is-label {
    width: 64px;
    height: 12px;
    margin-bottom: 12px;
  }
}

.doctors-sidebar-history-empty {
  margin: 4px 4px 0;
  padding: 24px 16px;
  border: 1px dashed var(--border-primary);
  border-radius: var(--radius-xl);
  text-align: center;

  svg {
    margin: 0 auto 8px;
    color: var(--text-tertiary);
  }
}

.doctors-sidebar-history-empty-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-sidebar-history-empty-copy {
  margin: 4px 0 0;
  color: var(--text-tertiary);
  @include m.text-xs;
}

@media (max-width: 767px) {
  /* The mobile shell is block and this sidebar is fixed, not a desktop grid
     allocation. Explicit viewport units define its bound; dvh follows toolbar
     changes while vh supplies the fallback. */
  .doctors-sidebar--viewport-bounded {
    height: 100vh;
    height: 100dvh;
  }

  .doctors-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 1100;
    width: min(280px, 84vw);
    min-width: min(280px, 84vw);
    transform: translateX(-100%);
    transition: transform 0.2s ease-out;

    &.is-open {
      transform: translateX(0);
      box-shadow: var(--shadow-xl);
    }
  }

  // On a phone the Patients section shows fewer patients, so Evidence stays in view.
  .doctors-sidebar-patient.is-wide-only {
    display: none;
  }

  .doctors-sidebar-fold {
    display: none;
  }

  .doctors-sidebar-overlay-close {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 2;
    display: block;

    button {
      @include m.button-icon(36px);
    }
  }
}
</style>
