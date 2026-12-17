<script setup lang="ts">
import type { CreateConversationResult } from '@/stores/medaskDoctorsChat'
import type { DoctorsQuestionPayload } from '@/types/medaskDoctors'
import type { WatchStopHandle } from 'vue'
import { onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsChatTopBar from '@/components/medask-doctors/chat/DoctorsChatTopBar.vue'
import DoctorsComposer from '@/components/medask-doctors/chat/DoctorsComposer.vue'
import DoctorsDocumentsPanel from '@/components/medask-doctors/chat/DoctorsDocumentsPanel.vue'
import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'
import { useNewConversationUploadCoordinator } from '@/composables/useNewConversationUploadCoordinator'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

const authStore = useMedaskDoctorsAuthStore()
const chatStore = useMedaskDoctorsChatStore()
const uiStore = useMedaskDoctorsUiStore()
const router = useRouter()
const deployEnv: string = import.meta.env.VITE_DEPLOY_ENV ?? 'local'
const { coordinateUploads } = useNewConversationUploadCoordinator()

/** How long the first-time "all set" message stays before it leaves by itself. */
const ALL_SET_TOAST_MS: number = 6000

onMounted(async (): Promise<void> => {
  // A doctor who has just finished setting up lands here first: tell them once.
  // The doctor's details can still be loading, so wait for them to name them.
  if (authStore.takeNewlySetUp()) {
    const stop: WatchStopHandle = watch(
      (): string | undefined => authStore.doctor?.full_name,
      (fullName: string | undefined): void => {
        if (fullName === undefined) {
          return
        }
        const name: string = fullName.trim()
        uiStore.showToast({
          title: name ? `You're all set, ${name}` : "You're all set",
          message: 'Your MedSyn account is ready. Ask your first clinical question to get started.',
          isDismissible: true,
          durationMs: ALL_SET_TOAST_MS,
        })
        queueMicrotask((): void => stop())
      },
      { immediate: true },
    )
  }
  chatStore.beginNewChatLifecycle()
  await chatStore.hydrateStarterPrompts(authStore.starterPrompts)
  await chatStore.loadSidebar()
})

interface OpenCreatedConversationOptions {
  readonly creation: CreateConversationResult
}
async function handleQuestion(payload: DoctorsQuestionPayload): Promise<void> {
  const creation: CreateConversationResult =
    await chatStore.createConversationFromQuestion({
      question: payload.question,
    })
  await openCreatedConversation({ creation })
}
/** Navigate only while the creating doctor's ticket remains current. */
async function openCreatedConversation(
  options: OpenCreatedConversationOptions,
): Promise<void> {
  const creation: CreateConversationResult = options.creation
  if (creation.kind === 'rejected') return
  if (!chatStore.isChatAccessCurrent(creation)) return
  await router.push(`/chat/${creation.conversation.id}`)
}

async function handleComposerUploadFiles(payload: {
  files: File[]
}): Promise<void> {
  await coordinateUploads({ files: payload.files, attachToComposer: true })
}

async function handlePanelUploadFiles(payload: {
  files: File[]
}): Promise<void> {
  await coordinateUploads({ files: payload.files, attachToComposer: false })
}

function handleToggleDocuments(): void {
  chatStore.toggleDocumentsPanel()
}

</script>

<template>
  <DoctorsSidebarShell viewport-bounded>
    <div class="doctors-chat-page">
      <DoctorsMobileTopBar title="New conversation" />
      <div class="doctors-chat-region">
        <div class="doctors-chat-column is-empty">
          <DoctorsChatTopBar
            class="doctors-chat-empty-topbar"
            title="New conversation"
            :document-count="0"
            :is-documents-panel-open="chatStore.isDocumentsPanelOpen"
            :can-export="false"
            hide-actions
            @toggle-documents="handleToggleDocuments"
          />
          <div
            class="doctors-chat-empty-body"
            tabindex="0"
            role="region"
            aria-label="Conversation starters"
          >
            <div class="doctors-chat-empty-content">
              <!-- A fixed line with the MedSyn mark, as Claude does. It never changes with the time of day. -->
              <h1 class="doctors-chat-empty-title">
                <DoctorsLogo variant="mark" :height="34" class="doctors-empty-mark" />
                <span>Ask a clinical question</span>
              </h1>
            </div>
          </div>
          <DoctorsComposer
            conversation-id=""
            placeholder="Ask about a drug, a condition or a guideline…"
            @send="handleQuestion"
            @upload-files="handleComposerUploadFiles"
          />
          <div class="doctors-chat-empty-spacer" aria-hidden="true" />
        </div>
        <DoctorsDocumentsPanel
          conversation-id=""
          :conversation-documents="chatStore.conversationDocuments"
          :is-open="chatStore.isDocumentsPanelOpen"
          :citations="[]"
          :doctor-id="authStore.doctor?.id ?? ''"
          :deploy-env="deployEnv"
          @close="handleToggleDocuments"
          @upload-files="handlePanelUploadFiles"
        />
      </div>
    </div>
  </DoctorsSidebarShell>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

// Wide screens: the question and the composer sit together in the middle of
// the page. The body above and the spacer below share the free height.
.doctors-chat-empty-body {
  display: flex;
  flex: 1 1 0;
  align-items: flex-end;
  justify-content: center;
  min-height: 4rem;
  min-width: 0;
  padding: 32px 20px 24px;
  overflow-y: auto;
  overflow-x: hidden;
  text-align: center;
}

.doctors-chat-empty-content {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
}

.doctors-chat-empty-body:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -2px;
}

.doctors-chat-empty-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.025em;
  @include m.display-xs;
}

.doctors-chat-empty-spacer {
  flex: 1 1 0;
  min-height: 0;
}

// Phones: the question is centred and the composer sits at the bottom, above the keyboard.
@media (max-width: 767px) {
  .doctors-chat-empty-topbar {
    display: none;
  }

  .doctors-chat-empty-body {
    align-items: center;
  }

  .doctors-chat-empty-spacer {
    display: none;
  }
}
</style>
