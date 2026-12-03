<script setup lang="ts">
import type { ChatAccessTicket } from '@/stores/medaskDoctorsChat'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useConversationDocumentUploads } from '@/composables/useConversationDocumentUploads'
import { MEDASK_DOCTORS_FLAGS } from '@/lib/medaskDoctorsFlags'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import type {
  AskQuestionResult,
  DoctorsConversationDocument,
  DoctorsQuestionPayload,
  MedaskDoctorsAgentSpeedMode,
} from '@/types/medaskDoctors'
import { MEDASK_DOCTORS_AGENT_SPEED_MODES } from '@/types/medaskDoctors'

interface ModeOption {
  value: MedaskDoctorsAgentSpeedMode
  label: string
  icon: string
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
    icon: '🚀',
    description: 'Quickest. Uses a smaller model.',
  },
  instant: {
    label: 'Instant',
    icon: '⚡',
    description: 'Fastest. Short answers, light evidence.',
  },
  thinking: {
    label: 'Thinking',
    icon: '🧠',
    description: 'Balanced. Deeper reasoning.',
  },
  professional: {
    label: 'Professional',
    icon: '⭐',
    description: 'Thorough. Long-form, fully cited.',
  },
  researcher: {
    label: 'Researcher',
    icon: '🔬',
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
const { partitionConversationDocumentFiles } = useConversationDocumentUploads()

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
    !props.disabled,
)

const pendingDocuments = computed<DoctorsConversationDocument[]>(() =>
  chatStore.conversationDocuments.filter(
    (candidate: DoctorsConversationDocument): boolean =>
      chatStore.pendingAttachmentIds.includes(candidate.id) ||
      candidate.status === 'uploading',
  ),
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

function triggerFilePicker(): void {
  fileInputRef.value?.click()
}

function onFileInputChange(event: Event): void {
  const input: HTMLInputElement = event.target as HTMLInputElement
  const files: File[] = Array.from(input.files ?? [])
  const { accepted }: { accepted: File[] } = partitionConversationDocumentFiles(
    { files },
  )
  void onComposerFiles({ files: accepted })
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
  const { accepted }: { accepted: File[] } = partitionConversationDocumentFiles(
    { files },
  )
  void onComposerFiles({ files: accepted })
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
    <div
      class="doctors-composer-shell"
      :class="{ 'is-dragover': isDragOver }"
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
        <button
          v-if="MEDASK_DOCTORS_FLAGS.composerAttachments"
          type="button"
          class="doctors-composer-attach"
          aria-label="Attach document"
          :disabled="props.disabled"
          @click="triggerFilePicker"
        >
          <DoctorsIcon name="paperclip" :size="16" />
        </button>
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
            <span class="doctors-mode-chip-icon">{{ currentMode.icon }}</span>
            <span class="doctors-mode-chip-label">{{ currentMode.label }}</span>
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
              <span class="doctors-mode-menu-item-icon">{{ option.icon }}</span>
              <span class="doctors-mode-menu-item-body">
                <span class="doctors-mode-menu-item-label">{{
                  option.label
                }}</span>
                <span class="doctors-mode-menu-item-desc">{{
                  option.description
                }}</span>
              </span>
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
            >
              <span class="doctors-composer-chip-name">{{
                pendingDocument.documentName
              }}</span>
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
            </span>
          </div>
          <textarea
            ref="inputRef"
            v-model="draft"
            class="doctors-composer-input"
            aria-label="Clinical question"
            :placeholder="props.placeholder"
            :disabled="props.disabled"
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
          <DoctorsIcon v-else name="send" :size="15" />
        </button>
      </div>
    </div>
    <p
      v-if="isSendBlockedByUpload"
      class="doctors-composer-upload-wait"
      role="status"
    >
      Uploading attachments — you can send as soon as every upload finishes.
    </p>
    <p class="doctors-composer-disclaimer">
      Answers are AI-generated for licensed professionals only. Always verify
      before clinical use.
      <a href="#">Full disclaimer</a>.
    </p>
  </div>
</template>

<style scoped lang="scss">
.doctors-composer-root {
  flex-shrink: 0;
  min-width: 0;
  padding: 0.75rem 1rem 1rem;
  border-top: 1px solid var(--medask-ink-200);
  background-color: var(--medask-ink-50);
}

.doctors-composer-shell {
  position: relative;
  max-width: 52.5rem;
  margin: 0 auto;
}

.doctors-composer-card {
  display: flex;
  align-items: flex-end;
  gap: 0.625rem;
  max-width: 52.5rem;
  margin: 0 auto;
  padding: 0.75rem;
  border: 1.5px solid var(--medask-ink-200);
  border-radius: 0.875rem;
  background-color: #fff;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

/* Pending attachments sit above the input, inside the same card. */
.doctors-composer-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
}

.doctors-composer-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.doctors-composer-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4375rem;
  padding: 0.25rem 0.375rem 0.25rem 0.3125rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.5rem;
  background-color: var(--medask-ink-50);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--medask-ink-800);
}

.doctors-composer-chip.is-uploading {
  border-color: #f0dcb4;
  background-color: var(--medask-state-uploading-bg);
  color: var(--medask-state-uploading);
}

.doctors-composer-chip.is-failed {
  border-color: #f0c8c8;
  background-color: var(--medask-state-failed-bg);
  color: var(--medask-state-failed);
}

.doctors-composer-chip-name {
  max-width: 11rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-composer-chip-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.125rem;
  height: 1.125rem;
  border: 0;
  border-radius: 0.3125rem;
  background-color: transparent;
  color: currentColor;
  opacity: 0.6;
}

.doctors-composer-chip-remove:hover {
  opacity: 1;
  background-color: rgba(13, 22, 38, 0.06);
}

.doctors-composer-attach,
.doctors-composer-send {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.75rem;
  flex-shrink: 0;
}

.doctors-composer-attach {
  border: 1px solid var(--medask-ink-200);
  background-color: transparent;
  color: var(--medask-ink-500);
}

.doctors-composer-attach:hover {
  border-color: var(--medask-teal-500);
  color: var(--medask-teal-600);
  background-color: var(--medask-teal-50);
}

.doctors-composer-send {
  border: 0;
  background-color: var(--medask-navy-800);
  color: #fff;

  &:disabled {
    background-color: var(--medask-ink-200);
    color: var(--medask-ink-400);
  }
}

.doctors-composer-input {
  width: 100%;
  min-height: 1.75rem;
  /* max-height is bound from COMPOSER_MAX_VISIBLE_LINES in the script. */
  overflow-y: auto;
  border: 0;
  outline: 0;
  resize: none;
  font-size: 0.90625rem;
  line-height: 1.5;
  color: var(--medask-ink-900);
  background-color: transparent;
}

/* Drop state — the composer itself is the target. */
.doctors-composer-shell.is-dragover .doctors-composer-card {
  border-color: var(--medask-teal-500);
  border-style: dashed;
  background-color: var(--medask-teal-50);
}

.doctors-composer-dropveil {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-radius: 0.875rem;
  background-color: rgba(238, 248, 247, 0.94);
  color: var(--medask-teal-600);
  font-size: 0.84375rem;
  font-weight: 700;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s ease;
}

.doctors-composer-shell.is-dragover .doctors-composer-dropveil {
  opacity: 1;
}

.doctors-composer-file-input {
  display: none;
}

// ─── Mode picker ─────────────────────────────────────────────────────────────

.doctors-mode-picker {
  position: relative;
  flex-shrink: 0;
}

.doctors-mode-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3125rem;
  height: 2rem;
  padding: 0 0.625rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.625rem;
  background-color: var(--medask-ink-50);
  color: var(--medask-ink-700);
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;

  &:hover:not(:disabled) {
    background-color: var(--medask-ink-100);
    border-color: var(--medask-ink-300);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.doctors-mode-chip-icon {
  font-size: 0.875rem;
  line-height: 1;
}

.doctors-mode-chip-label {
  font-size: 0.75rem;
}

.doctors-mode-menu {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 100;
  min-width: 14rem;
  padding: 0.375rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
  background-color: #fff;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.doctors-mode-menu-item {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  width: 100%;
  padding: 0.5rem 0.625rem;
  border: 0;
  border-radius: 0.5rem;
  background-color: transparent;
  color: var(--medask-ink-800);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease;

  &:hover {
    background-color: var(--medask-ink-50);
  }

  &--active {
    background-color: var(--medask-ink-100);
  }
}

.doctors-mode-menu-item-icon {
  font-size: 1rem;
  line-height: 1.4;
  flex-shrink: 0;
}

.doctors-mode-menu-item-body {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.doctors-mode-menu-item-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--medask-ink-900);
}

.doctors-mode-menu-item-desc {
  font-size: 0.71875rem;
  color: var(--medask-ink-500);
}

.doctors-composer-upload-wait {
  max-width: 52.5rem;
  margin: 0.375rem auto 0;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--medask-state-uploading);
}

.doctors-composer-send-spinner {
  width: 0.9375rem;
  height: 0.9375rem;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 999px;
  animation: doctors-composer-send-spin 0.7s linear infinite;
}

@keyframes doctors-composer-send-spin {
  to {
    transform: rotate(360deg);
  }
}

.doctors-composer-disclaimer {
  max-width: 52.5rem;
  margin: 0.625rem auto 0;
  text-align: center;
  font-size: 0.71875rem;
  color: var(--medask-ink-400);

  a {
    color: var(--medask-ink-500);
    text-decoration: underline;
  }
}
</style>
