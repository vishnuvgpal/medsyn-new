<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'

import DoctorsComposer from '@/components/medask-doctors/chat/DoctorsComposer.vue'
import DoctorsMessageList from '@/components/medask-doctors/chat/DoctorsMessageList.vue'
import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsStreamingIndicator from '@/components/medask-doctors/chat/DoctorsStreamingIndicator.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
import DoctorsPatientContextDrawer from '@/components/medask-doctors/patients/DoctorsPatientContextDrawer.vue'
import DoctorsPatientContextStrip from '@/components/medask-doctors/patients/DoctorsPatientContextStrip.vue'
import DoctorsPatientNoteDialog from '@/components/medask-doctors/patients/DoctorsPatientNoteDialog.vue'
import DoctorsPatientReportViewer from '@/components/medask-doctors/patients/DoctorsPatientReportViewer.vue'
import DoctorsTranscribeButton from '@/components/medask-doctors/patients/DoctorsTranscribeButton.vue'
import DoctorsFullPageMessage from '@/components/medask-doctors/shared/DoctorsFullPageMessage.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'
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
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type {
  AskQuestionResult,
  DoctorsQuestionPayload,
} from '@/types/medaskDoctors'
import type {
  DoctorsPatientChat,
  DoctorsPatientReport,
  DoctorsPatientVisit,
} from '@/types/medaskDoctorsPatients'

// A chat about one patient. It is an ordinary conversation: the same message
// list, the same question box and the same live answer as the general chat.
// What differs is the band above the question box, which says whose details
// the answer uses, and the panel that lists them.
const props = defineProps<{
  patient_id: string
  conversation_id: string
}>()

const chatStore = useMedaskDoctorsChatStore()
const patientsStore = useMedaskDoctorsPatientsStore()
const uiStore = useMedaskDoctorsUiStore()
const { copyText } = useClipboard()
const { activePatient: patient, activePatientState } = storeToRefs(patientsStore)

const loadFailure = ref<'chat-missing' | 'patient-missing' | 'generic' | null>(null)
const isConversationLoaded = ref<boolean>(false)
const isContextOpen = ref<boolean>(false)
// A note or a report from the context panel opens over the chat, so the doctor
// reads it without leaving the conversation.
const viewingVisit = ref<DoctorsPatientVisit | null>(null)
const viewingReport = ref<DoctorsPatientReport | null>(null)
const isStartingChat = ref<boolean>(false)
const router = useRouter()
let viewRevision: number = 0

async function showRouteConversation(): Promise<void> {
  viewRevision += 1
  const revision: number = viewRevision
  const chatAccessTicket: ChatAccessTicket | null = chatStore.captureChatAccessTicket()
  if (chatAccessTicket === null) {
    return
  }
  const conversationId: string = props.conversation_id
  loadFailure.value = null
  isConversationLoaded.value = false
  // A conversation opened under a patient belongs to that patient, not to the general history.
  patientsStore.markPatientChat({ conversationId })
  chatStore.selectConversation({ conversationId })

  const patientLoad: Promise<void> = patientsStore.loadPatient({ patientId: props.patient_id })
  void chatStore.loadSidebar()
  try {
    await chatStore.loadConversation({ conversationId })
  } catch (error: unknown) {
    if (revision !== viewRevision) return
    loadFailure.value =
      error instanceof MedaskDoctorsApiError &&
      (error.code === 'conversation_not_found' || error.status === 404)
        ? 'chat-missing'
        : 'generic'
    return
  }
  await patientLoad
  if (revision !== viewRevision) return
  if (activePatientState.value === 'missing') {
    loadFailure.value = 'patient-missing'
    return
  }
  if (activePatientState.value === 'failed') {
    loadFailure.value = 'generic'
    return
  }
  isConversationLoaded.value = true
  await chatStore.loadConversationDocuments({ conversationId })
}

onMounted(showRouteConversation)
watch((): string => `${props.patient_id}/${props.conversation_id}`, showRouteConversation)
watch(
  (): boolean => chatStore.chatAccess === 'open',
  async (isOpen: boolean): Promise<void> => {
    if (isOpen) await showRouteConversation()
  },
)
onUnmounted((): void => {
  viewRevision += 1
})

/** Nothing asked yet: the page invites the first question about this patient. */
const isEmpty = computed<boolean>(
  (): boolean =>
    isConversationLoaded.value &&
    chatStore.messages.length === 0 &&
    !chatStore.isActiveConversationAwaitingAnswer,
)

const chatTitle = computed<string>((): string =>
  isEmpty.value ? 'New chat' : (chatStore.activeConversationTitle ?? 'Conversation'),
)

// Summarise, PDF and copy work the same way as in the general chat: the
// summary is the plugin's, and PDF and copy cover the whole conversation.
const { render: renderMarkdown } = useMarkdown()
const { printHtml } = usePrintDocument()

const canExportConversation = computed<boolean>((): boolean =>
  hasExportableMessages({ messages: chatStore.messages }),
)

/** Copy every turn of the conversation as labelled plain text. */
async function copyConversation(): Promise<void> {
  if (!canExportConversation.value) {
    return
  }
  const copied: boolean = await copyText(
    buildConversationPlainText({ title: chatTitle.value, messages: chatStore.messages }),
  )
  uiStore.showToast({
    message: copied ? 'Conversation copied to clipboard' : 'Unable to copy conversation',
    ...(copied ? {} : { tone: 'error' as const }),
  })
}

/** Open the browser print dialog with the whole conversation, for "Save as PDF". */
function printConversationPdf(): void {
  if (!canExportConversation.value) {
    return
  }
  printHtml({
    html: buildConversationPrintHtml({
      title: chatTitle.value,
      messages: chatStore.messages,
      renderMarkdown,
      exportedAt: new Date(),
    }),
  })
}

/** Another chat about the same patient, straight from the chat the doctor is in. */
async function startNewChat(): Promise<void> {
  if (isStartingChat.value) {
    return
  }
  isStartingChat.value = true
  try {
    const conversationId: string = await patientsStore.createChat({ patientId: props.patient_id })
    await router.push(`/patients/${props.patient_id}/chat/${conversationId}`)
  } catch {
    uiStore.showToast({ message: 'A new chat could not be started. Try again.', tone: 'error' })
  } finally {
    isStartingChat.value = false
  }
}

async function sendQuestion(payload: DoctorsQuestionPayload): Promise<AskQuestionResult> {
  const conversationId: string = props.conversation_id
  const chatAccessTicket: ChatAccessTicket | null = chatStore.captureChatAccessTicket()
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
    uiStore.showToast({ message: 'Unable to send question — please try again' })
  }
  // The first question gives a new chat its title; fetch the patient again so the chat is listed.
  const isListed: boolean =
    patient.value?.chats.some((chat: DoctorsPatientChat): boolean => chat.id === conversationId) ?? false
  if (!isListed && props.conversation_id === conversationId) {
    void patientsStore.loadPatient({ patientId: props.patient_id })
  }
  return result
}

function onAskFollowUp(payload: DoctorsQuestionPayload): void {
  void sendQuestion(payload)
}

async function copyResponse(payload: { text: string }): Promise<void> {
  const copied: boolean = await copyText(payload.text)
  uiStore.showToast({ message: copied ? 'Response copied to clipboard' : 'Unable to copy response' })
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
  isAwayFromLatest.value = region.scrollHeight - region.scrollTop - region.clientHeight > JUMP_THRESHOLD_PX
}

async function jumpToLatest(): Promise<void> {
  await nextTick()
  const region: HTMLElement | null = messagesRegion.value
  region?.scrollTo({ top: region.scrollHeight, behavior: 'smooth' })
}
</script>

<template>
  <DoctorsSidebarShell viewport-bounded>
    <div class="doctors-chat-page">
      <DoctorsMobileTopBar :title="chatTitle">
        <template v-if="patient" #title>
          <span class="doctors-patient-chat-mobile-title">
            <RouterLink class="doctors-patient-chip-link" :to="`/patients/${patient.id}`">{{ patient.name }}</RouterLink>
            <span>{{ chatTitle }}</span>
          </span>
        </template>
        <!-- Phones only: one tap to another chat about this patient. -->
        <button
          v-if="!loadFailure && !isEmpty"
          type="button"
          class="doctors-patient-chat-copy"
          aria-label="New chat for this patient"
          :disabled="isStartingChat"
          @click="startNewChat"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
          </svg>
        </button>
      </DoctorsMobileTopBar>

      <div class="doctors-chat-region">
        <div class="doctors-chat-column" :class="{ 'is-empty': isEmpty }">
          <header class="doctors-patient-chat-topbar" :class="{ 'has-actions': !loadFailure && !isEmpty }">
            <!--
              The patient's name chip, then the chat title. The chip opens the
              patient's record, so there is no separate back arrow. It comes from
              the link between the chat and the patient, not from the chat's
              title, so it is right whatever the chat is called. Evidence chats
              never carry one.
            -->
            <div class="doctors-patient-chat-heading">
              <RouterLink
                v-if="patient"
                class="doctors-patient-chip-link"
                :to="`/patients/${patient.id}`"
                :title="`Open ${patient.name}'s record`"
              >
                {{ patient.name }} · {{ patient.age }}{{ patient.sex }}
              </RouterLink>
              <strong>{{ chatTitle }}</strong>
            </div>
            <div v-if="!loadFailure && !isEmpty" class="doctors-patient-chat-actions">
              <DoctorsPluginSlot
                name="conversation-actions"
                :conversation-id="props.conversation_id"
              />
              <button
                type="button"
                class="doctors-patient-chat-action"
                :disabled="!canExportConversation"
                aria-label="Save conversation as PDF"
                title="Save conversation as PDF"
                @click="printConversationPdf"
              >
                <DoctorsIcon name="download" :size="14" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                class="doctors-patient-chat-copy"
                :disabled="!canExportConversation"
                aria-label="Copy conversation"
                title="Copy conversation"
                @click="copyConversation"
              >
                <DoctorsIcon name="copy" :size="14" />
              </button>
              <button
                type="button"
                class="doctors-patient-chat-action is-new"
                :disabled="isStartingChat"
                :title="patient ? `New chat about ${patient.name}` : 'New chat for this patient'"
                @click="startNewChat"
              >
                <DoctorsIcon name="plus" :size="14" />
                <span>New chat</span>
              </button>
            </div>
          </header>

          <DoctorsFullPageMessage v-if="loadFailure" :kind="loadFailure" embedded />

          <template v-else-if="isEmpty">
            <div class="doctors-patient-chat-empty" tabindex="0" role="region" aria-label="New patient chat">
              <div class="doctors-patient-chat-empty-content">
                <h1 class="doctors-patient-chat-empty-title">
                  <DoctorsLogo variant="mark" :height="34" />
                  <span>Ask about this patient</span>
                </h1>
                <p class="doctors-patient-chat-empty-copy">
                  Answers use this patient's details and reports, together with the guidelines.
                </p>
              </div>
            </div>
          </template>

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
                  @retry="onAskFollowUp"
                />
                <DoctorsStreamingIndicator
                  :is-streaming="chatStore.isActiveConversationAwaitingAnswer"
                  :status-messages="chatStore.statusMessages"
                />
              </div>
            </div>
            <button v-if="isAwayFromLatest" type="button" class="doctors-chat-jump" @click="jumpToLatest">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 5v14M19 12l-7 7-7-7" />
              </svg>
              Jump to latest
            </button>
          </div>

          <DoctorsComposer
            v-if="!loadFailure"
            :conversation-id="props.conversation_id"
            :placeholder="isEmpty ? 'Ask about this patient…' : 'Ask a follow-up question…'"
            :submit-question="sendQuestion"
            @send="sendQuestion"
          >
            <template v-if="patient" #context>
              <DoctorsPatientContextStrip :patient="patient" @view="isContextOpen = true" />
            </template>
            <template v-if="patient" #tools>
              <DoctorsTranscribeButton :patient-id="patient.id" source="patient" :label="patient.name" variant="icon" />
            </template>
          </DoctorsComposer>
          <div v-if="isEmpty" class="doctors-patient-chat-empty-spacer" aria-hidden="true" />
        </div>
      </div>
    </div>

    <DoctorsPatientContextDrawer
      v-if="patient"
      :is-open="isContextOpen"
      :patient="patient"
      :is-covered="viewingVisit !== null || viewingReport !== null"
      @close="isContextOpen = false"
      @view-visit="viewingVisit = $event"
      @view-report="viewingReport = $event"
    />
    <DoctorsPatientNoteDialog v-if="viewingVisit" :visit="viewingVisit" @close="viewingVisit = null" />
    <DoctorsPatientReportViewer
      v-if="viewingReport && patient"
      :key="viewingReport.id"
      :patient-id="patient.id"
      :patient-name="patient.name"
      :report="viewingReport"
      @close="viewingReport = null"
    />
    <DoctorsPluginSlot
      name="conversation-panel"
      :conversation-id="props.conversation_id"
    />
  </DoctorsSidebarShell>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-patient-chat-topbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 65px;
  padding: 14px 32px;
  border-bottom: 1px solid var(--border-secondary);
}

.doctors-patient-chat-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;

  strong {
    color: var(--text-primary);
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    @include m.text-sm;
  }
}

// The patient's name before the chat title. It opens the patient's record.
.doctors-patient-chip-link {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: var(--radius-md);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  @include m.text-xs;
}

.doctors-patient-chat-mobile-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.doctors-patient-chat-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
}

// Same look as the evidence chat's top bar actions.
.doctors-patient-chat-action {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  font-weight: 600;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover:not(:disabled) {
    border-color: var(--border-primary);
    background-color: var(--bg-secondary);
    color: var(--text-primary);
  }

  // "New chat" is the one action that starts something, so it reads a step stronger.
  &.is-new {
    border-color: var(--border-primary);
    color: var(--text-primary);
    box-shadow: var(--shadow-xs);
  }
}

.doctors-patient-chat-copy {
  @include m.button-icon(36px);
  flex-shrink: 0;
  border: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
}

// New chat: the invitation and the question box sit together in the middle.
.doctors-patient-chat-empty {
  display: flex;
  flex: 1 1 0;
  align-items: flex-end;
  justify-content: center;
  min-height: 4rem;
  min-width: 0;
  padding: 32px 20px 24px;
  overflow-y: auto;
  text-align: center;

  &:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }
}

.doctors-patient-chat-empty-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 0 0 8px;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.025em;
  @include m.display-xs;
}

.doctors-patient-chat-empty-copy {
  margin: 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-patient-chat-empty-spacer {
  flex: 1 1 0;
  min-height: 0;
}

// The first question box is a little narrower than the follow-up one.
.doctors-chat-column.is-empty :deep(.doctors-composer-frame) {
  max-width: 696px;
}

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

  &:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }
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
  /*
    The phone top bar already shows the patient and the title, so this bar
    only carries the actions, as in the evidence chat.
  */
  .doctors-patient-chat-topbar {
    display: none;
    justify-content: flex-end;
    min-height: 0;
    padding: 12px 16px;

    &.has-actions {
      display: flex;
    }
  }

  .doctors-patient-chat-heading,
  .doctors-patient-chat-action.is-new {
    display: none;
  }

  .doctors-patient-chat-empty {
    align-items: center;
  }

  .doctors-patient-chat-empty-spacer {
    display: none;
  }

  .doctors-chat-active-body {
    padding: 20px 16px;
  }
}
</style>
