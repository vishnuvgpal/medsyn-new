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
// Chats about a patient are listed under that patient, not in the general history.
const generalConversations = computed<DoctorsConversationSummary[]>((): DoctorsConversationSummary[] =>
  conversations.value.filter(
    (conversation: DoctorsConversationSummary): boolean =>
      !conversation.is_patient_scoped && !patientsStore.isPatientChat(conversation.id),
  ),
)
const { groups } = useMedaskDoctorsConversationHistory({ conversations: generalConversations })
/** On a patient's page or in a patient chat, that patient's chats sit above the general history. */
const currentPatient = computed<DoctorsPatient | null>((): DoctorsPatient | null => {
  const patientId: unknown = route.params.patient_id
  const patient: DoctorsPatient | null = patientsStore.activePatient
  return MEDASK_DOCTORS_FLAGS.patientManagement && typeof patientId === 'string' && patient?.id === patientId
    ? patient
    : null
})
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

async function handleSelectPatientChat(chatId: string): Promise<void> {
  if (!currentPatient.value) {
    return
  }
  await router.push(`/patients/${currentPatient.value.id}/chat/${chatId}`)
  uiStore.closeMobileSidebar()
}

async function handleOpenPatients(): Promise<void> {
  await router.push('/patients')
}

async function handleOpenSearch(): Promise<void> {
  uiStore.openSearch()
  await uiStore.updateSearchQuery({ query: '' })
}
</script>

<template>
  <aside
    class="doctors-sidebar doctors-sidebar-gradient doctors-brand-noise"
    :class="{ 'is-open': uiStore.isMobileSidebarOpen }"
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
    </div>
    <div class="doctors-sidebar-actions">
      <button
        type="button"
        class="doctors-sidebar-primary-action"
        @click="handleNewChat"
      >
        <DoctorsIcon name="plus" :size="14" />
        <span>New chat</span>
      </button>
    </div>
    <nav class="doctors-sidebar-nav" aria-label="Main">
      <button
        type="button"
        class="doctors-sidebar-icon-action doctors-sidebar-nav-item"
        aria-label="Search"
        @click="handleOpenSearch"
      >
        <DoctorsIcon name="search" :size="15" />
        <span class="doctors-sidebar-nav-label">Search</span>
        <kbd class="doctors-sidebar-nav-hint">Ctrl K</kbd>
      </button>
      <div
        v-if="MEDASK_DOCTORS_FLAGS.patientManagement"
        class="doctors-sidebar-link-row"
      >
        <button
          type="button"
          class="doctors-sidebar-inline-link doctors-sidebar-nav-item"
          @click="handleOpenPatients"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M19 8v6M22 11h-6" />
          </svg>
          <span class="doctors-sidebar-nav-label">Patients</span>
        </button>
      </div>
    </nav>
    <div
      class="doctors-sidebar-list"
      tabindex="0"
      role="region"
      aria-label="Conversation history"
    >
      <section
        v-if="currentPatient"
        class="doctors-sidebar-history-group doctors-sidebar-patient-group"
        :aria-labelledby="`${historyHeadingId}-patient`"
      >
        <h2 :id="`${historyHeadingId}-patient`" class="doctors-sidebar-list-label is-patient">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg>
          {{ currentPatient.name }} · {{ currentPatient.age }}{{ currentPatient.sex }}
        </h2>
        <button
          v-for="chat in currentPatient.chats"
          :key="chat.id"
          type="button"
          class="doctors-sidebar-patient-chat"
          :class="{ 'is-active': chat.id === props.activeConversationId }"
          :aria-current="chat.id === props.activeConversationId ? 'page' : undefined"
          @click="handleSelectPatientChat(chat.id)"
        >
          {{ chat.title }}
        </button>
      </section>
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
          {{ currentPatient ? `General · ${group.label}` : group.label }}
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
        <p class="doctors-sidebar-history-empty-title">No chats yet</p>
        <p class="doctors-sidebar-history-empty-copy">
          Your questions and answers appear here, so you can come back to them.
        </p>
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
  color: var(--text-primary);
  overflow: hidden;
}

/* Thin, quiet scrollbars that take the text colour, so they read on the menu
   surface in light and dark. Include the short-height escape and account-menu scrollers. */
.doctors-sidebar,
.doctors-sidebar-list,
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

  .doctors-sidebar-list {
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
  padding: 20px 20px 16px;
}

.doctors-sidebar-actions {
  padding: 0 12px 8px;
}

.doctors-sidebar-primary-action {
  @include m.button-primary;
  width: 100%;
  box-shadow: var(--shadow-xs);
}

.doctors-sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 12px 8px;
}

.doctors-sidebar-nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-secondary);
  font-weight: 500;
  text-align: left;
  transition: background-color 0.15s ease, color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  svg {
    flex-shrink: 0;
    color: var(--text-tertiary);
  }

  &:hover {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
  }
}

.doctors-sidebar-nav-label {
  flex: 1;
}

.doctors-sidebar-nav-hint {
  padding: 0;
  background: none;
  color: var(--text-tertiary);
  font-family: var(--font-ui);
  font-weight: 500;
  @include m.text-xs;
}

.doctors-sidebar-list {
  flex: 1;
  min-height: 0;
  padding: 12px;
  overflow-y: auto;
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

// A patient's own chats, above the general history.
.doctors-sidebar-patient-group {
  margin-bottom: 16px;
}

.doctors-sidebar-list-label.is-patient {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-accent);
}

.doctors-sidebar-patient-chat {
  display: block;
  width: 100%;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-secondary);
  font-weight: 500;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
  }

  &.is-active {
    border-color: var(--border-secondary);
    background-color: var(--bg-primary);
    color: var(--text-primary);
    box-shadow: var(--shadow-xs);
  }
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
