<script setup lang="ts">
import { useId, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'

import { useMedaskDoctorsConversationHistory } from '@/composables/useMedaskDoctorsConversationHistory'
import medsynLogoUrl from '@/assets/medask-doctors/medsyn-logo-dark.svg'
import DoctorsProfileFooter from '@/components/medask-doctors/chat/DoctorsProfileFooter.vue'
import DoctorsSidebarChatItem from '@/components/medask-doctors/chat/DoctorsSidebarChatItem.vue'
import DoctorsUsageCard from '@/components/medask-doctors/chat/DoctorsUsageCard.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsConversationSummary } from '@/types/medaskDoctors'

const props = defineProps<{
  activeConversationId?: string
}>()

const authStore = useMedaskDoctorsAuthStore()
const chatStore = useMedaskDoctorsChatStore()
const uiStore = useMedaskDoctorsUiStore()
const router = useRouter()
const { isHydrated, isSignedIn } = storeToRefs(authStore)
const { usage, conversations } = storeToRefs(chatStore)
const { groups } = useMedaskDoctorsConversationHistory({ conversations })
const historyHeadingId: string = useId()
let hasStartedSidebarLoad: boolean = false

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
    await chatStore.loadSidebar()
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
      <img :src="medsynLogoUrl" alt="MedSyn" />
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
      <button
        type="button"
        class="doctors-sidebar-icon-action"
        aria-label="Search"
        @click="handleOpenSearch"
      >
        <DoctorsIcon name="search" :size="15" />
      </button>
    </div>

    <div
      v-if="MEDASK_DOCTORS_FLAGS.patientManagement"
      class="doctors-sidebar-link-row"
    >
      <button
        type="button"
        class="doctors-sidebar-inline-link"
        @click="handleOpenPatients"
      >
        View patients
      </button>
    </div>

    <div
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
    </div>

    <DoctorsUsageCard :usage="usage" />
    <DoctorsProfileFooter :summary="chatStore.sidebarSummary" />
  </aside>
</template>

<style scoped lang="scss">
.doctors-sidebar {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  color: #fff;
  overflow: hidden;
}

/* Translucent thumbs leave the navy/teal gradient visible instead of adding
   a separate rail. Include the short-height escape and account-menu scrollers. */
.doctors-sidebar,
.doctors-sidebar-list,
:deep(.doctors-profile-menu) {
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.32) transparent;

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
    background-color: rgba(255, 255, 255, 0.32);
    background-clip: padding-box;
  }

  &:hover,
  &:focus-within {
    scrollbar-color: rgba(255, 255, 255, 0.5) transparent;

    &::-webkit-scrollbar-thumb {
      background-color: rgba(255, 255, 255, 0.5);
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

.doctors-sidebar-overlay-close {
  display: none;
}

.doctors-sidebar-logo-card {
  position: relative;
  z-index: 1;
  padding: 1.25rem 1.25rem 1rem;

  // White + teal logo sits directly on the dark sidebar gradient.
  img {
    display: block;
    height: 2rem;
    width: auto;
    max-width: 100%;
  }
}

.doctors-sidebar-actions {
  display: flex;
  gap: 0.5rem;
  padding: 0 1rem 1rem;
}

.doctors-sidebar-primary-action,
.doctors-sidebar-icon-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 2.5rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.75rem;
  background-color: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-size: 0.875rem;
  font-weight: 600;
}

.doctors-sidebar-primary-action {
  flex: 1;
}

.doctors-sidebar-icon-action {
  width: 2.5rem;
}

.doctors-sidebar-link-row {
  padding: 0 1rem 0.75rem;
}

.doctors-sidebar-inline-link {
  border: 0;
  background-color: transparent;
  color: rgba(255, 255, 255, 0.72);
  font-size: 0.8125rem;
  font-weight: 500;
}

.doctors-sidebar-list {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  padding: 0.5rem;
}

.doctors-sidebar-list-label {
  margin: 0;
  padding: 0.375rem 0.75rem 0.5rem;
  font-size: 0.65625rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.45);
}

.doctors-sidebar-list:focus-visible {
  outline: 2px solid var(--medask-blue-action);
  outline-offset: -2px;
}

.doctors-sidebar--viewport-bounded {
  min-height: 0;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;

  .doctors-sidebar-logo-card,
  .doctors-sidebar-actions,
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
    width: min(17.5rem, 84vw);
    min-width: min(17.5rem, 84vw);
    transform: translateX(-100%);
    transition: transform 0.2s ease-out;

    &.is-open {
      transform: translateX(0);
    }
  }

  .doctors-sidebar-overlay-close {
    display: block;
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
    z-index: 2;

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.25rem;
      height: 2.25rem;
      border: 0;
      border-radius: 0.625rem;
      background-color: rgba(255, 255, 255, 0.1);
      color: #fff;
    }
  }
}
</style>
