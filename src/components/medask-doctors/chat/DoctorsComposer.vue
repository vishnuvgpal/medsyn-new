<script setup lang="ts">
import type { ChatAccessTicket } from '@/stores/medaskDoctorsChat'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { useConversationDocumentUploads } from '@/composables/useConversationDocumentUploads'
import type { RejectedConversationDocumentFile } from '@/composables/useConversationDocumentUploads'
import { useOnlineStatus } from '@/composables/useOnlineStatus'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { CLINICAL_DISCLAIMER_PATH } from '@/lib/medaskDoctorsLegal'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type {
  AskQuestionResult,
  DoctorsConversationDocument,
  DoctorsQuestionPayload,
  DoctorsUsageSnapshot,
  MedaskDoctorsAgentSpeedMode,
} from '@/types/medaskDoctors'
import { MEDASK_DOCTORS_AGENT_SPEED_MODES } from '@/types/medaskDoctors'

interface ModeOption {
  value: MedaskDoctorsAgentSpeedMode
  label: string
  description: string
}

// Compiler-enforced sync: adding a new mode to MedaskDoctorsAgentSpeedMode
// forces a matching entry here, and MODE_OPTIONS derives from the constant.
type ModeOptionMetaMap = {
  [K in MedaskDoctorsAgentSpeedMode]: Omit<ModeOption, 'value'>
}

const MODE_OPTION_META: ModeOptionMetaMap = {
  fast: {
    label: 'Fast',
    description: 'Quickest. Uses a smaller model.',
  },
  instant: {
    label: 'Instant',
    description: 'Fastest. Short answers, light evidence.',
  },
  thinking: {
    label: 'Thinking',
    description: 'Balanced. Deeper reasoning.',
  },
  professional: {
    label: 'Professional',
    description: 'Thorough. Long-form, fully cited.',
  },
  researcher: {
    label: 'Researcher',
    description: 'Deepest. Reasoning enabled, largest budget.',
  },
}

const MODE_OPTIONS: ModeOption[] = MEDASK_DOCTORS_AGENT_SPEED_MODES.map(
  (v: MedaskDoctorsAgentSpeedMode): ModeOption => ({
    value: v,
    ...MODE_OPTION_META[v],
  }),
)

const props = withDefaults(
  defineProps<{
    conversationId: string
    placeholder?: string
    disabled?: boolean
    submitQuestion?: (
      payload: DoctorsQuestionPayload,
    ) => Promise<AskQuestionResult>
  }>(),
  {
    placeholder: 'Ask a clinical question, or attach a document to analyse…',
    disabled: false,
  },
)

const emit = defineEmits<{
  send: [payload: DoctorsQuestionPayload]
  uploadFiles: [payload: { files: File[] }]
}>()

const chatStore = useMedaskDoctorsChatStore()
const uiStore = useMedaskDoctorsUiStore()
const { partitionConversationDocumentFiles } = useConversationDocumentUploads()
const { isOnline } = useOnlineStatus()

// A file the composer would not take (wrong type or too large). Shown inside
// the question box until dismissed or the next file is picked.
const refusedFile = ref<RejectedConversationDocumentFile | null>(null)

// The server admits a question only while the doctor's own credit balance is
// above zero, and only when credit accounting is enforced. The box follows
// the same rule from the usage answer, so the doctor is told before asking.
const UNSPENDABLE_ALLOCATION_STATES: ReadonlySet<string> = new Set<string>([
  'not_allocated',
  'inactive_subscription',
  'expired',
])

const budgetState = computed<'ok' | 'used-up' | 'unavailable'>(
  (): 'ok' | 'used-up' | 'unavailable' => {
    const usage: DoctorsUsageSnapshot | null = chatStore.usage
    if (usage === null || usage.accounting_enforcement_mode !== 'enforced') return 'ok'
    if (usage.allocation_state !== undefined && UNSPENDABLE_ALLOCATION_STATES.has(usage.allocation_state)) {
      return 'unavailable'
    }
    if (usage.allocation_state !== 'allocated') return 'ok'
    const available: number | null | undefined = usage.available_allocation_credits
    const isSpent: boolean =
      usage.is_over_limit === true || (typeof available === 'number' && available <= 0)
    return isSpent ? 'used-up' : 'ok'
  },
)
const isInputLocked = computed<boolean>(
  (): boolean => props.disabled || budgetState.value !== 'ok' || !isOnline.value,
)
const activePlaceholder = computed<string>((): string => {
  if (budgetState.value === 'used-up') return 'Your budget is used up.'
  if (budgetState.value === 'unavailable') return 'New questions are not available right now.'
  if (!isOnline.value) return 'You are offline. Reconnect to ask a question.'
  return props.placeholder
})

const draft = ref<string>('')

// The composer grows with the question the doctor is writing, up to this many
// lines, then scrolls. Long clinical questions stay readable while being typed
// without the composer taking over the viewport.
const COMPOSER_MAX_VISIBLE_LINES = 15

// One line box is 1.5em because .doctors-composer-input sets line-height: 1.5,
// so the cap is expressed in em and follows the font size.
const composerMaxHeight = `${COMPOSER_MAX_VISIBLE_LINES * 1.5}em`

const inputRef = ref<HTMLTextAreaElement | null>(null)

/**
 * Resize the composer to fit its current content.
 *
 * Called by the `draft` watcher after every change, so it covers both typing
 * and the programmatic clear that follows a send. Height is reset to `auto`
 * first because `scrollHeight` reports the content height only when the
 * element is not already holding itself open at the previous value. The
 * 15-line cap is applied by `max-height`, and `overflow-y: auto` scrolls
 * past it.
 */
function syncInputHeight(): void {
  const element: HTMLTextAreaElement | null = inputRef.value
  if (!element) {
    return
  }
  element.style.height = 'auto'
  element.style.height = `${element.scrollHeight}px`
}

let draftRevision: number = 0
watch(
  draft,
  (): void => {
    draftRevision += 1
  },
  { flush: 'sync' },
)
watch(draft, async (): Promise<void> => {
  await nextTick()
  syncInputHeight()
})
const modeChipRef = ref<HTMLElement | null>(null)
const isModeMenuOpen = ref<boolean>(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragOver = ref<boolean>(false)

// Send is gated on settled uploads, not just on text: consuming
// pendingAttachmentIds while an upload is still in the air ships the question
// with an empty conversation_document_ids list and the LLM never sees the
// document. Enter and the send button share this one gate.
const isSendBlockedByUpload = computed<boolean>(
  (): boolean => chatStore.hasUploadsInFlight,
)

const isSendBlockedByConversation = computed<boolean>(
  (): boolean =>
    props.conversationId !== '' &&
    !chatStore.isConversationAcceptingQuestions({
      conversationId: props.conversationId,
    }),
)
const canSend = computed<boolean>(
  (): boolean =>
    draft.value.trim().length > 0 &&
    !isSendBlockedByUpload.value &&
    !isSendBlockedByConversation.value &&
    !isInputLocked.value,
)

const pendingDocuments = computed<DoctorsConversationDocument[]>(() =>
  chatStore.conversationDocuments.filter(
    (candidate: DoctorsConversationDocument): boolean =>
      chatStore.pendingAttachmentIds.includes(candidate.id) ||
      candidate.status === 'uploading',
  ),
)

// An upload the server refused or that failed on the way (for example a scanned
// PDF over the page limit). The server's own message is shown under the file name.
const failedDocument = computed<DoctorsConversationDocument | null>(
  (): DoctorsConversationDocument | null =>
    chatStore.conversationDocuments.find(
      (candidate: DoctorsConversationDocument): boolean => candidate.status === 'failed',
    ) ?? null,
)
const currentMode = computed<ModeOption>((): ModeOption => {
  const match: ModeOption | undefined = MODE_OPTIONS.find(
    (opt: ModeOption): boolean => opt.value === chatStore.agentSpeedMode,
  )
  return match ?? MODE_OPTIONS[0]!
})

function pickMode(mode: MedaskDoctorsAgentSpeedMode): void {
  chatStore.setAgentSpeedMode(mode)
  isModeMenuOpen.value = false
}

function toggleModeMenu(): void {
  isModeMenuOpen.value = !isModeMenuOpen.value
}

function handleClickOutside(event: MouseEvent): void {
  if (!isModeMenuOpen.value) {
    return
  }
  const target: Node | null = event.target as Node | null
  if (modeChipRef.value && target && !modeChipRef.value.contains(target)) {
    isModeMenuOpen.value = false
  }
}

/** Submit once; recover an unpublished question only while its draft still owns the input. */
async function handleSubmit(): Promise<void> {
  const question: string = draft.value.trim()
  if (!canSend.value) return
  if (!props.submitQuestion) {
    emit('send', { question })
    draft.value = ''
    return
  }
  const originalDraft: string = draft.value
  const conversationId: string = props.conversationId
  const chatAccessTicket: ChatAccessTicket | null =
    chatStore.captureChatAccessTicket()
  draft.value = ''
  const submittedDraftRevision: number = draftRevision
  const result: AskQuestionResult = await props.submitQuestion({ question })
  if (result.kind !== 'startupFailed' || chatAccessTicket === null) return
  if (
    props.conversationId !== conversationId ||
    !chatStore.isChatAccessCurrent({ chatAccessTicket })
  )
    return
  if (draftRevision === submittedDraftRevision) draft.value = originalDraft
}

async function onComposerFiles(params: { files: File[] }): Promise<void> {
  if (!props.conversationId) {
    emit('uploadFiles', { files: params.files })
    return
  }
  const chatAccessTicket: ChatAccessTicket | null =
    chatStore.captureChatAccessTicket()
  if (chatAccessTicket === null) return
  const conversationId: string = props.conversationId
  for (const file of params.files) {
    if (!chatStore.isChatAccessCurrent({ chatAccessTicket })) return
    await chatStore.uploadConversationDocument({
      conversationId,
      file,
      attachToComposer: true,
      chatAccessTicket,
    })
  }
}

/** Upload the files that pass the checks; show the first refused one in the box. */
function takeFiles(params: { files: File[] }): void {
  const { accepted, rejected } = partitionConversationDocumentFiles({
    files: params.files,
    silent: true,
  })
  refusedFile.value = rejected[0] ?? null
  void onComposerFiles({ files: accepted })
}

function documentSizeLabel(pendingDocument: DoctorsConversationDocument): string {
  const bytes: number | null = pendingDocument.documentSizeInBytes
  if (bytes === null) {
    return pendingDocument.documentSizeInMb === null ? '' : `${pendingDocument.documentSizeInMb} MB`
  }
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function triggerFilePicker(): void {
  fileInputRef.value?.click()
}

function onFileInputChange(event: Event): void {
  const input: HTMLInputElement = event.target as HTMLInputElement
  const files: File[] = Array.from(input.files ?? [])
  takeFiles({ files })
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

function onDragEnter(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = true
}

function onDragOver(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = true
}

function onDragLeave(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = false
}

function onDrop(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = false
  const files: File[] = Array.from(event.dataTransfer?.files ?? [])
  takeFiles({ files })
}

function onRemoveChip(params: { conversationDocumentId: string }): void {
  void chatStore.removeConversationDocument({
    conversationId: props.conversationId,
    conversationDocumentId: params.conversationDocumentId,
  })
}

onMounted((): void => {
  document.addEventListener('click', handleClickOutside)
})

onBeforeUnmount((): void => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div class="doctors-composer-root">
    <div class="doctors-composer-frame">
      <slot name="context" />
      <div
        class="doctors-composer-shell"
        :class="{ 'is-dragover': isDragOver, 'has-context': $slots.context }"
        @dragenter.prevent="onDragEnter"
        @dragover.prevent="onDragOver"
        @dragleave.prevent="onDragLeave"
        @drop.prevent="onDrop"
      >
        <div class="doctors-composer-dropveil" aria-hidden="true">
          <DoctorsIcon name="paperclip" :size="16" />
          Drop to attach to this question
        </div>
        <div class="doctors-composer-card">
          <div class="doctors-composer-tools">
            <button
              v-if="MEDASK_DOCTORS_FLAGS.composerAttachments"
              type="button"
              class="doctors-composer-attach"
              aria-label="Attach document"
              title="Attach a file"
              :disabled="isInputLocked"
              @click="triggerFilePicker"
            >
              <DoctorsIcon name="paperclip" :size="18" />
            </button>
            <!-- Extra buttons beside Attach. The patient chat puts the microphone here. -->
            <slot name="tools" />
          </div>
          <input
            ref="fileInputRef"
            type="file"
            multiple
            class="doctors-composer-file-input"
            accept=".pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.svg,.webp"
            @change="onFileInputChange"
          />

          <!-- Mode selector chip -->
          <div ref="modeChipRef" class="doctors-mode-picker">
            <button
              type="button"
              class="doctors-mode-chip"
              :disabled="props.disabled"
              :aria-label="`Speed mode: ${currentMode.label}`"
              :aria-expanded="isModeMenuOpen"
              aria-haspopup="listbox"
              @click="toggleModeMenu"
            >
              <span class="doctors-mode-chip-label">{{ currentMode.label }}</span>
              <svg
                class="doctors-mode-chip-caret"
                :class="{ 'is-open': isModeMenuOpen }"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            <div
              v-if="isModeMenuOpen"
              class="doctors-mode-menu"
              role="listbox"
              :aria-label="'Select speed mode'"
            >
              <button
                v-for="option in MODE_OPTIONS"
                :key="option.value"
                type="button"
                class="doctors-mode-menu-item"
                :class="{
                  'doctors-mode-menu-item--active':
                    option.value === chatStore.agentSpeedMode,
                }"
                role="option"
                :aria-selected="option.value === chatStore.agentSpeedMode"
                @click="pickMode(option.value)"
              >
                <span class="doctors-mode-menu-item-body">
                  <span class="doctors-mode-menu-item-label">{{
                    option.label
                  }}</span>
                  <span class="doctors-mode-menu-item-desc">{{
                    option.description
                  }}</span>
                </span>
                <svg
                  v-if="option.value === chatStore.agentSpeedMode"
                  class="doctors-mode-menu-item-check"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </button>
            </div>
          </div>

          <div class="doctors-composer-body">
            <div
              v-if="pendingDocuments.length"
              class="doctors-composer-attachments"
            >
              <span
                v-for="pendingDocument in pendingDocuments"
                :key="pendingDocument.id"
                class="doctors-composer-chip"
                :class="`is-${pendingDocument.status}`"
                :title="pendingDocument.errorLabel ?? undefined"
              >
                <DoctorsSpinner v-if="pendingDocument.status === 'uploading'" :size="11" />
                <svg v-else-if="pendingDocument.status === 'failed'" class="doctors-composer-chip-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <svg v-else class="doctors-composer-chip-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <span class="doctors-composer-chip-name">{{
                  pendingDocument.documentName
                }}</span>
                <span class="doctors-composer-chip-meta">
                  <template v-if="pendingDocument.status === 'uploading'">{{ pendingDocument.progress }}%</template>
                  <template v-else-if="pendingDocument.status === 'failed'">Upload failed</template>
                  <template v-else>{{ documentSizeLabel(pendingDocument) }}</template>
                </span>
                <button
                  type="button"
                  class="doctors-composer-chip-remove"
                  :aria-label="`Remove ${pendingDocument.documentName}`"
                  @click="
                    onRemoveChip({ conversationDocumentId: pendingDocument.id })
                  "
                >
                  <DoctorsIcon name="close" :size="11" />
                </button>
                <span
                  v-if="pendingDocument.status === 'uploading'"
                  class="doctors-composer-chip-progress"
                  :style="{ width: `${pendingDocument.progress}%` }"
                />
              </span>
            </div>

            <div v-if="refusedFile" class="doctors-composer-notice is-warning" role="alert">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <path d="M12 9v4M12 17h.01" />
                <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
              </svg>
              <p class="doctors-composer-notice-copy">
                <strong>{{ refusedFile.documentName }}</strong>
                <span>{{ refusedFile.reason }}</span>
              </p>
              <button type="button" class="doctors-composer-notice-dismiss" aria-label="Dismiss" @click="refusedFile = null">
                <DoctorsIcon name="close" :size="12" />
              </button>
            </div>

            <div v-if="failedDocument" class="doctors-composer-notice is-warning" role="alert">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <path d="M12 9v4M12 17h.01" />
                <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
              </svg>
              <p class="doctors-composer-notice-copy">
                <strong>{{ failedDocument.documentName }}</strong>
                <span>{{ failedDocument.errorLabel ?? 'Upload failed. Try again.' }}</span>
              </p>
              <button
                type="button"
                class="doctors-composer-notice-dismiss"
                aria-label="Dismiss"
                @click="onRemoveChip({ conversationDocumentId: failedDocument.id })"
              >
                <DoctorsIcon name="close" :size="12" />
              </button>
            </div>

            <!-- Shown when the doctor has no credits to spend. Details are in the usage dialog. -->
            <div v-if="budgetState !== 'ok'" class="doctors-composer-notice is-neutral" role="status">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <rect x="4" y="10" width="16" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              <div class="doctors-composer-notice-copy">
                <strong>{{ budgetState === 'used-up' ? 'Your budget is used up' : 'No budget is available to you' }}</strong>
                <span>
                  You can still read everything in your history. New questions resume once your budget is refilled.
                  <button type="button" class="doctors-composer-notice-link" @click="uiStore.openUsage()">View usage</button>
                </span>
              </div>
            </div>

            <textarea
              ref="inputRef"
              v-model="draft"
              class="doctors-composer-input"
              aria-label="Clinical question"
              :placeholder="activePlaceholder"
              :disabled="isInputLocked"
              :style="{ maxHeight: composerMaxHeight }"
              rows="1"
              @keydown.enter.exact.prevent="handleSubmit"
            />
          </div>
          <button
            type="button"
            class="doctors-composer-send"
            :disabled="!canSend || props.disabled"
            :aria-label="
              isSendBlockedByUpload ? 'Waiting for uploads to finish' : 'Send'
            "
            :title="
              isSendBlockedByUpload ? 'Waiting for uploads to finish…' : undefined
            "
            @click="handleSubmit"
          >
            <span
              v-if="isSendBlockedByUpload"
              class="doctors-composer-send-spinner"
              aria-hidden="true"
            ></span>
            <DoctorsIcon v-else name="send" :size="16" />
          </button>
        </div>
      </div>
    </div>
    <p
      v-if="isSendBlockedByUpload"
      class="doctors-composer-upload-wait"
      role="status"
    >
      Uploading attachments. You can send as soon as every upload finishes.
    </p>
    <p class="doctors-composer-disclaimer">
      Answers are AI-generated for licensed professionals only. Always verify
      before clinical use.
      <RouterLink :to="CLINICAL_DISCLAIMER_PATH" target="_blank" rel="noopener">Full disclaimer</RouterLink>.
    </p>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-composer-root {
  flex-shrink: 0;
  padding: 8px 32px 16px;
  background-color: var(--bg-primary);
}

.doctors-composer-frame {
  max-width: 840px;
  margin: 0 auto;
}

.doctors-composer-shell {
  position: relative;
}

// One card: the question on top, the tools in a row underneath.
.doctors-composer-card {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  grid-template-areas:
    'body body body body'
    'attach mode . send';
  align-items: center;
  column-gap: 6px;
  padding: 0 10px 10px;
  border: 1px solid var(--border-primary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-sm);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:focus-within {
    border-color: var(--focus-ring);
    @include m.focus-shadow;
  }
}

// With a patient context strip on top, the card joins it.
.doctors-composer-shell.has-context .doctors-composer-card {
  border-top-color: var(--border-accent-subtle);
  border-top-left-radius: 0;
  border-top-right-radius: 0;
}

.doctors-composer-shell.is-dragover .doctors-composer-card {
  border-color: var(--border-accent);
  border-style: dashed;
}

.doctors-composer-dropveil {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
  font-weight: 600;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s ease;
  @include m.text-sm;
}

.doctors-composer-shell.is-dragover .doctors-composer-dropveil {
  opacity: 1;
}

.doctors-composer-tools {
  display: flex;
  grid-area: attach;
  align-items: center;
  gap: 2px;
}

.doctors-composer-attach {
  @include m.button-icon(32px);
}

.doctors-composer-file-input {
  display: none;
}

.doctors-mode-picker {
  position: relative;
  grid-area: mode;
}

.doctors-mode-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 8px 0 12px;
  border: 1px solid var(--border-primary);
  border-radius: var(--chip-radius);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  font-weight: 500;
  transition: background-color 0.15s ease, color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover:not(:disabled) {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
  }
}

.doctors-mode-chip-caret {
  color: var(--text-tertiary);
  transition: transform 0.2s ease;

  &.is-open {
    transform: rotate(180deg);
  }
}

.doctors-mode-menu {
  position: absolute;
  bottom: 100%;
  left: 0;
  z-index: 100;
  width: 290px;
  max-width: calc(100vw - 48px);
  margin-bottom: 8px;
  padding: 6px;
  border: 1px solid var(--border-tertiary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-lg);
  @include m.raised-surface;
}

.doctors-mode-menu-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 10px;
  border: 0;
  border-radius: var(--radius-xl);
  background-color: transparent;
  text-align: left;
  transition: background-color 0.15s ease;

  &:hover {
    background-color: var(--bg-secondary);
  }
}

.doctors-mode-menu-item--active {
  background-color: var(--bg-accent-subtle);

  &:hover {
    background-color: var(--bg-accent-subtle);
  }
}

.doctors-mode-menu-item-body {
  flex: 1;
  min-width: 0;
}

.doctors-mode-menu-item-label {
  display: block;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-mode-menu-item-desc {
  display: block;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-mode-menu-item-check {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--text-accent);
}

.doctors-composer-body {
  grid-area: body;
  min-width: 0;
}

.doctors-composer-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 12px 2px 0;
}

.doctors-composer-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 4px 4px 4px 10px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  background-color: var(--bg-secondary);
  color: var(--text-secondary);
  font-weight: 500;
  overflow: hidden;
  @include m.text-xs;

  &.is-failed {
    border-color: color-mix(in srgb, var(--fg-error-primary) 35%, transparent);
    background-color: var(--bg-error-primary);
    color: var(--text-error-primary);

    .doctors-composer-chip-icon { color: var(--fg-error-primary); }
    .doctors-composer-chip-meta { color: var(--text-error-primary); }
  }
}

.doctors-composer-chip-icon {
  flex-shrink: 0;
  color: var(--text-tertiary);
}

.doctors-composer-chip-name {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-composer-chip-meta {
  flex-shrink: 0;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
}

.doctors-composer-chip-remove {
  flex-shrink: 0;
  color: var(--text-tertiary);
  @include m.button-icon(20px);
}

.doctors-composer-chip-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 2px;
  background-color: var(--bg-accent);
  transition: width 0.2s ease;
}

.doctors-composer-notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 12px 2px 0;
  padding: 10px 14px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-secondary);

  svg {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--text-secondary);
  }

  &.is-warning {
    border-color: color-mix(in srgb, var(--fg-warning-primary) 35%, transparent);
    background-color: var(--bg-warning-primary);

    svg { color: var(--fg-warning-primary); }
    .doctors-composer-notice-copy,
    .doctors-composer-notice-copy strong { color: var(--text-warning-primary); }
  }

  &.is-compact {
    align-items: center;
  }
}

.doctors-composer-notice-dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: var(--fg-warning-primary);
}

.doctors-composer-notice-link {
  padding: 0;
  border: 0;
  background: none;
  font-weight: 600;
  @include m.link;
  @include m.text-xs;
}

.doctors-composer-notice-copy {
  flex: 1;
  margin: 0;
  color: var(--text-tertiary);
  @include m.text-xs;

  strong {
    color: var(--text-primary);
    font-weight: 600;
  }

  > strong,
  > span {
    display: block;
  }
}

.doctors-composer-notice.is-neutral .doctors-composer-notice-copy > strong {
  margin-bottom: 2px;
  @include m.text-sm;
}

.doctors-composer-notice-dismiss {
  margin: -2px -4px 0 0;
  color: var(--text-warning-primary);
  @include m.button-icon(24px);
}

.doctors-composer-input {
  display: block;
  width: 100%;
  min-height: 48px;
  padding: 14px 6px 4px;
  border: 0;
  background-color: transparent;
  color: var(--text-primary);
  outline: none;
  resize: none;
  /* max-height is bound from COMPOSER_MAX_VISIBLE_LINES in the script. */
  overflow-y: auto;
  @include m.text-md;

  &::placeholder {
    color: var(--text-quaternary);
    /* One line, so a long placeholder is cut with dots, not clipped mid-line. */
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:focus-visible {
    outline: none;
  }
}

.doctors-composer-send {
  grid-area: send;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background-color: var(--button-primary-bg);
  color: var(--button-primary-fg);
  transition: background-color 0.15s ease;
  @include m.focus-visible-ring;

  &:hover:not(:disabled) {
    background-color: var(--button-primary-bg_hover);
  }

  &:disabled {
    background-color: var(--bg-quaternary);
    color: var(--text-quaternary);
  }
}

.doctors-composer-send-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid color-mix(in srgb, currentColor 30%, transparent);
  border-top-color: currentColor;
  border-radius: var(--radius-full);
  animation: doctors-composer-send-spin 0.8s linear infinite;
}

@keyframes doctors-composer-send-spin {
  to {
    transform: rotate(360deg);
  }
}

.doctors-composer-upload-wait {
  max-width: 840px;
  margin: 8px auto 0;
  color: var(--text-tertiary);
  text-align: center;
  @include m.text-xs;
}

.doctors-composer-disclaimer {
  max-width: 840px;
  margin: 8px auto 0;
  color: var(--text-tertiary);
  text-align: center;
  @include m.text-xs;

  a {
    color: var(--text-tertiary);
    text-decoration: underline;
  }
}

@media (max-width: 767px) {
  .doctors-composer-root {
    padding: 8px 12px 12px;
  }

  .doctors-composer-chip-name {
    max-width: 140px;
  }
}
</style>
