<script setup lang="ts">
import type { CreateConversationResult } from '@/stores/medaskDoctorsChat'
import type { DoctorsQuestionPayload } from '@/types/medaskDoctors'
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsChatTopBar from '@/components/medask-doctors/chat/DoctorsChatTopBar.vue'
import DoctorsComposer from '@/components/medask-doctors/chat/DoctorsComposer.vue'
import DoctorsDocumentsPanel from '@/components/medask-doctors/chat/DoctorsDocumentsPanel.vue'
import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsStarterCardGrid from '@/components/medask-doctors/chat/DoctorsStarterCardGrid.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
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

onMounted(async (): Promise<void> => {
  chatStore.beginNewChatLifecycle()
  await chatStore.hydrateStarterPrompts(authStore.starterPrompts)
  await chatStore.loadSidebar()
})

interface OpenCreatedConversationOptions {
  readonly creation: CreateConversationResult
}
async function handleStarterPrompt(promptId: string): Promise<void> {
  const creation: CreateConversationResult =
    await chatStore.createConversationFromPrompt({ promptId })
  await openCreatedConversation({ creation })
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

function handleCopy(): void {
  uiStore.showToast({ message: 'Copied to clipboard' })
}
</script>

<template>
  <DoctorsSidebarShell viewport-bounded>
    <div class="doctors-chat-page">
      <DoctorsMobileTopBar title="New conversation">
        <button
          type="button"
          class="doctors-chat-mobile-copy"
          aria-label="Copy"
          @click="handleCopy"
        >
          ⧉
        </button>
      </DoctorsMobileTopBar>
      <div class="doctors-chat-region">
        <div class="doctors-chat-column">
          <DoctorsChatTopBar
            title="New conversation"
            :document-count="0"
            :is-documents-panel-open="chatStore.isDocumentsPanelOpen"
            @copy="handleCopy"
            @toggle-documents="handleToggleDocuments"
          />

          <div
            class="doctors-chat-empty-body"
            tabindex="0"
            role="region"
            aria-label="Conversation starters"
          >
            <div class="doctors-chat-empty-content">
              <div class="doctors-chat-empty-logo">◇</div>
              <h1 class="doctors-chat-empty-title">
                How can we help today, {{ authStore.doctorFirstName }}?
              </h1>
              <p class="doctors-chat-empty-copy">
                Ask a clinical question, discuss a case, or upload a document
                for focused analysis. MedAsk retrieves from proprietary medical
                literature, clinical guidelines, and PubMed.
              </p>
              <DoctorsStarterCardGrid
                :prompts="authStore.starterPrompts"
                @select="handleStarterPrompt"
              />
            </div>
          </div>

          <DoctorsComposer
            conversation-id=""
            @send="handleQuestion"
            @upload-files="handleComposerUploadFiles"
          />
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
.doctors-chat-mobile-copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.125rem;
  height: 2.125rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.625rem;
  background-color: #fff;
  color: var(--medask-ink-700);
}

.doctors-chat-empty-body {
  display: flex;
  flex: 1 1 0;
  min-height: 4rem;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 2rem 1.25rem;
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
  margin-block: auto;
}

.doctors-chat-empty-body:focus-visible {
  outline: 2px solid var(--medask-blue-action);
  outline-offset: -2px;
}

.doctors-chat-empty-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 4rem;
  height: 4rem;
  margin-bottom: 1.25rem;
  border: 1px solid var(--medask-teal-100);
  border-radius: 1rem;
  background: linear-gradient(135deg, #eef8f7, #e8f6f4);
  color: var(--medask-teal-600);
  font-size: 1.5rem;
}

.doctors-chat-empty-title {
  margin: 0 0 0.625rem;
  font-size: 1.625rem;
  line-height: 1.2;
  letter-spacing: -0.02em;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-chat-empty-copy {
  max-width: 32.5rem;
  margin: 0 0 2rem;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--medask-ink-500);
}
</style>
