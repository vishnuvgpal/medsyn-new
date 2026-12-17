<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import DoctorsChatTopBar from '@/components/medask-doctors/chat/DoctorsChatTopBar.vue'
import DoctorsComposer from '@/components/medask-doctors/chat/DoctorsComposer.vue'
import DoctorsDocumentsPanel from '@/components/medask-doctors/chat/DoctorsDocumentsPanel.vue'
import DoctorsMessageList from '@/components/medask-doctors/chat/DoctorsMessageList.vue'
import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsStreamingIndicator from '@/components/medask-doctors/chat/DoctorsStreamingIndicator.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
import DoctorsFullPageMessage from '@/components/medask-doctors/shared/DoctorsFullPageMessage.vue'
import DoctorsPluginSlot from '@/plugins/DoctorsPluginSlot.vue'
import { MedaskDoctorsApiError } from '@/api/medaskDoctorsApiClient'
import { useClipboard } from '@/composables/useClipboard'
import { useMarkdown } from '@/composables/useMarkdown'
import { usePrintDocument } from '@/composables/usePrintDocument'
import {
  buildConversationPlainText,
  buildConversationPrintHtml,
  hasExportableMessages,
} from '@/lib/conversationExport'
import type { ChatAccessTicket } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type {
  AskQuestionResult,
  ReadonlyDoctorsCitation,
  DoctorsConversationDocument,
  ReadonlyDoctorsMessage,
  DoctorsQuestionPayload,
} from '@/types/medaskDoctors'

const props = defineProps<{
  conversation_id: string
}>()

const authStore = useMedaskDoctorsAuthStore()
const chatStore = useMedaskDoctorsChatStore()
const uiStore = useMedaskDoctorsUiStore()
const { copyText } = useClipboard()
const { render: renderMarkdown } = useMarkdown()
const { printHtml } = usePrintDocument()
const deployEnv: string = import.meta.env.VITE_DEPLOY_ENV ?? 'local'

interface ViewStepOptions {
  readonly viewRevision: number
  readonly chatAccessTicket: ChatAccessTicket
}
interface ShowRouteConversationOptions {
  readonly includeSidebar: boolean
}
let viewRevision: number = 0
// Set when the conversation could not be loaded at all.
const loadFailure = ref<'chat-missing' | 'generic' | null>(null)
onMounted(async (): Promise<void> => {
  await showRouteConversation({ includeSidebar: true })
})
watch(
  (): string => props.conversation_id,
  async (): Promise<void> => {
    await showRouteConversation({ includeSidebar: false })
  },
)
watch(
  (): boolean => chatStore.chatAccess === 'open',
  async (isOpen: boolean): Promise<void> => {
    if (isOpen) await showRouteConversation({ includeSidebar: true })
  },
)
onUnmounted((): void => {
  viewRevision += 1
})
function beginViewStep(): ViewStepOptions | null {
  viewRevision += 1
  const chatAccessTicket: ChatAccessTicket | null =
    chatStore.captureChatAccessTicket()
  return chatAccessTicket === null ? null : { viewRevision, chatAccessTicket }
}
function isViewStepCurrent(options: ViewStepOptions): boolean {
  return (
    options.viewRevision === viewRevision &&
    chatStore.isChatAccessCurrent(options)
  )
}
async function showRouteConversation(
  options: ShowRouteConversationOptions,
): Promise<void> {
  const step: ViewStepOptions | null = beginViewStep()
  if (step === null) return
  const conversationId: string = props.conversation_id
  chatStore.selectConversation({ conversationId })
  if (options.includeSidebar) {
    await chatStore.loadSidebar()
    if (!isViewStepCurrent(step)) return
  }
  loadFailure.value = null
  try {
    await chatStore.loadConversation({ conversationId })
  } catch (error: unknown) {
    if (!isViewStepCurrent(step)) return
    // A conversation the server does not know (deleted, or another account's link).
    loadFailure.value =
      error instanceof MedaskDoctorsApiError &&
      (error.code === 'conversation_not_found' || error.status === 404)
        ? 'chat-missing'
        : 'generic'
    return
  }
  if (!isViewStepCurrent(step)) return
  await chatStore.loadConversationDocuments({ conversationId })
}

const lastAssistantMessage = computed<ReadonlyDoctorsMessage | undefined>(
  () => {
    return [...chatStore.messages]
      .reverse()
      .find(
        (message: ReadonlyDoctorsMessage): boolean =>
          message.role === 'assistant',
      )
  },
)

const latestAssistantCitations = computed<readonly ReadonlyDoctorsCitation[]>(
  () => {
    return lastAssistantMessage.value?.citations ?? []
  },
)

const documentCount = computed<number>(
  (): number =>
    chatStore.conversationDocuments.filter(
      (candidate: DoctorsConversationDocument): boolean =>
        candidate.status !== 'failed',
    ).length,
)

/** Forward intent; the transcript owns admission and lifetime. @param payload - Composer question. */
async function sendQuestion(
  payload: DoctorsQuestionPayload,
): Promise<AskQuestionResult> {
  const conversationId: string = props.conversation_id
  const chatAccessTicket: ChatAccessTicket | null =
    chatStore.captureChatAccessTicket()
  const result: AskQuestionResult = await chatStore.askQuestion({
    conversationId,
    question: payload.question,
  })
  if (
    result.kind === 'startupFailed' &&
    chatAccessTicket !== null &&
    props.conversation_id === conversationId &&
    chatStore.isChatAccessCurrent({ chatAccessTicket })
  ) {
    uiStore.showToast({
      message: 'Unable to send question — please try again',
    })
  }
  return result
}
/** Forward follow-up intent through the same synchronous admission. @param payload - Suggested question. */
function onAskFollowUp(payload: DoctorsQuestionPayload): void {
  void sendQuestion(payload)
}

function onToggleDocuments(): void {
  chatStore.toggleDocumentsPanel()
}

function onAttachExistingDocument(payload: {
  conversationDocumentId: string
}): void {
  chatStore.attachConversationDocument(payload)
}

// The panel is a first-class upload surface on the ACTIVE route too. Without
// this listener the panel's `upload-files` emit evaporated: a drop on the
// right-hand sidebar never reached the store, no upload ran, and the next
// question shipped conversation_document_ids: []. Panel uploads file into the
// library (attachToComposer: false) — the doctor attaches via the card.
async function onPanelUploadFiles(payload: { files: File[] }): Promise<void> {
  const chatAccessTicket: ChatAccessTicket | null =
    chatStore.captureChatAccessTicket()
  if (chatAccessTicket === null) return
  const conversationId: string = props.conversation_id
  for (const file of payload.files) {
    if (!chatStore.isChatAccessCurrent({ chatAccessTicket })) return
    await chatStore.uploadConversationDocument({
      conversationId,
      file,
      attachToComposer: false,
      chatAccessTicket,
    })
  }
}

/** Ask the same question again after a failed or interrupted answer. */
function onRetry(payload: DoctorsQuestionPayload): void {
  void sendQuestion(payload)
}

// "Jump to latest" appears when the doctor has scrolled up, away from the newest text.
const JUMP_THRESHOLD_PX: number = 160
const messagesRegion = ref<HTMLElement | null>(null)
const isAwayFromLatest = ref<boolean>(false)

function onMessagesScroll(): void {
  const region: HTMLElement | null = messagesRegion.value
  if (!region) {
    return
  }
  const distanceFromBottom: number = region.scrollHeight - region.scrollTop - region.clientHeight
  isAwayFromLatest.value = distanceFromBottom > JUMP_THRESHOLD_PX
}

async function jumpToLatest(): Promise<void> {
  await nextTick()
  const region: HTMLElement | null = messagesRegion.value
  region?.scrollTo({ top: region.scrollHeight, behavior: 'smooth' })
}

/** Copy one assistant response and announce the clipboard outcome through toast. */
async function copyResponse(payload: { text: string }): Promise<void> {
  const copied: boolean = await copyText(payload.text)
  uiStore.showToast({
    message: copied
      ? 'Response copied to clipboard'
      : 'Unable to copy response',
    ...(copied ? {} : { tone: 'error' as const }),
  })
}

const conversationTitle = computed<string>(
  (): string => chatStore.activeConversationTitle || 'Conversation',
)

const canExportConversation = computed<boolean>((): boolean =>
  hasExportableMessages({ messages: chatStore.messages }),
)

/**
 * Report an empty conversation instead of exporting nothing.
 *
 * @returns True when the conversation has content to export.
 */
function ensureExportable(): boolean {
  if (canExportConversation.value) return true
  uiStore.showToast({ message: 'Nothing to export yet' })
  return false
}

/** Copy every turn of the conversation as labelled plain text. */
async function copyConversation(): Promise<void> {
  if (!ensureExportable()) return
  const copied: boolean = await copyText(
    buildConversationPlainText({
      title: conversationTitle.value,
      messages: chatStore.messages,
    }),
  )
  uiStore.showToast({
    message: copied
      ? 'Conversation copied to clipboard'
      : 'Unable to copy conversation',
    ...(copied ? {} : { tone: 'error' as const }),
  })
}

/** Open the browser print dialog with the whole conversation, for "Save as PDF". */
function printConversationPdf(): void {
  if (!ensureExportable()) return
  printHtml({
    html: buildConversationPrintHtml({
      title: conversationTitle.value,
      messages: chatStore.messages,
      renderMarkdown,
      exportedAt: new Date(),
    }),
  })
}

</script>

<template>
  <DoctorsSidebarShell viewport-bounded>
    <div class="doctors-chat-page">
      <DoctorsMobileTopBar :title="chatStore.activeConversationTitle ?? 'Conversation'">
        <!-- Phones only: one tap to a new chat, since the menu is behind a button. -->
        <RouterLink class="doctors-chat-mobile-new" to="/chat" aria-label="New chat" title="New chat">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
          </svg>
        </RouterLink>
      </DoctorsMobileTopBar>
      <div class="doctors-chat-region">
        <div class="doctors-chat-column">
          <DoctorsChatTopBar
            :title="chatStore.activeConversationTitle ?? 'Conversation'"
            :document-count="documentCount"
            :is-documents-panel-open="chatStore.isDocumentsPanelOpen"
            :can-export="canExportConversation"
            :hide-actions="loadFailure !== null"
            @copy="copyConversation"
            @pdf="printConversationPdf"
            @toggle-documents="onToggleDocuments"
          >
            <template #actions>
              <DoctorsPluginSlot
                name="conversation-actions"
                :conversation-id="props.conversation_id"
              />
            </template>
          </DoctorsChatTopBar>

          <DoctorsFullPageMessage v-if="loadFailure" :kind="loadFailure" embedded />
          <div v-else class="doctors-chat-active-frame">
            <div
              ref="messagesRegion"
              class="doctors-chat-active-body"
              tabindex="0"
              role="region"
              aria-label="Conversation messages"
              @scroll.passive="onMessagesScroll"
            >
              <div class="doctors-chat-active-wrap">
                <DoctorsMessageList
                  :messages="chatStore.messages"
                  @ask="onAskFollowUp"
                  @copy="copyResponse"
                  @retry="onRetry"
                />
                <DoctorsStreamingIndicator
                  :is-streaming="chatStore.isActiveConversationAwaitingAnswer"
                  :status-messages="chatStore.statusMessages"
                />
              </div>
            </div>
            <button
              v-if="isAwayFromLatest"
              type="button"
              class="doctors-chat-jump"
              @click="jumpToLatest"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 5v14M19 12l-7 7-7-7" />
              </svg>
              Jump to latest
            </button>
          </div>

          <DoctorsComposer
            v-if="!loadFailure"
            :conversation-id="props.conversation_id"
            placeholder="Ask a follow-up question…"
            :submit-question="sendQuestion"
            @send="sendQuestion"
          />
        </div>

        <div
          class="doctors-docs-backdrop"
          :class="{ 'is-visible': chatStore.isDocumentsPanelOpen }"
          @click="onToggleDocuments"
        ></div>

        <DoctorsDocumentsPanel
          :conversation-id="props.conversation_id"
          :conversation-documents="chatStore.conversationDocuments"
          :is-open="chatStore.isDocumentsPanelOpen"
          :citations="latestAssistantCitations"
          :doctor-id="authStore.doctor?.id ?? ''"
          :deploy-env="deployEnv"
          @close="onToggleDocuments"
          @attach="onAttachExistingDocument"
          @upload-files="onPanelUploadFiles"
        />

        <DoctorsPluginSlot
          name="conversation-panel"
          :conversation-id="props.conversation_id"
        />
      </div>
    </div>
  </DoctorsSidebarShell>
</template>

<style scoped lang="scss">

@use '@/assets/css/doctors-mixins' as m;

.doctors-docs-backdrop {
  display: none;
}

// Holds the scrolling messages and the "Jump to latest" button that floats over them.
.doctors-chat-active-frame {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-height: 4rem;
  min-width: 0;
}

.doctors-chat-active-body {
  flex: 1 1 0;
  min-height: 4rem;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 32px 32px 20px;
}

.doctors-chat-active-body:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -2px;
}

.doctors-chat-active-wrap {
  max-width: 820px;
  margin: 0 auto;
}

.doctors-chat-jump {
  position: absolute;
  bottom: 12px;
  left: 50%;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-full);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  box-shadow: var(--shadow-md);
  font-weight: 600;
  transform: translateX(-50%);
  @include m.text-sm;

  &:hover {
    background-color: var(--bg-secondary);
  }
}

@media (max-width: 767px) {
  .doctors-chat-active-body {
    padding: 20px 16px;
  }
}

@media (max-width: 980px) {
  .doctors-docs-backdrop {
    position: fixed;
    z-index: 20;
    inset: 0;
    display: block;
    pointer-events: none;
    background: var(--bg-overlay);
    opacity: 0;
    transition: opacity 160ms ease;
  }

  .doctors-docs-backdrop.is-visible {
    pointer-events: auto;
    opacity: 1;
  }
}
.doctors-chat-mobile-new {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  color: var(--text-secondary);
}
</style>
