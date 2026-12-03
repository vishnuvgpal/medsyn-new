<script setup lang="ts">
import type {
  DoctorsConversationDocument,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
import { conversationDocumentFormatFamily } from '@/lib/conversationDocumentFormats'
import DoctorsFollowUpQuestions from '@/components/medask-doctors/chat/DoctorsFollowUpQuestions.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'

const props = withDefaults(
  defineProps<{
    message: ReadonlyDoctorsMessage
    renderedContent: string
    statusNote: string
    attachedDocuments?: DoctorsConversationDocument[]
    followUpQuestions?: string[]
    isFollowUpDisabled?: boolean
  }>(),
  {
    attachedDocuments: (): DoctorsConversationDocument[] => [],
    followUpQuestions: (): string[] => [],
    isFollowUpDisabled: false,
  },
)

const emit = defineEmits<{
  (event: 'ask', payload: { question: string }): void
  (event: 'copy', payload: { text: string }): void
}>()

const isUser: boolean = props.message.role === 'user'

function onAsk(payload: { question: string }): void {
  emit('ask', payload)
}

/** Emit this assistant response's original Markdown content for copying. */
function onCopy(): void {
  emit('copy', { text: props.message.content })
}
</script>

<template>
  <div class="doctors-message-bubble">
    <div
      v-if="!isUser && props.message.content"
      class="doctors-message-prose"
      v-html="props.renderedContent"
    />
    <div v-else-if="props.message.content" class="doctors-message-content">
      {{ props.message.content }}
    </div>

    <button
      v-if="!isUser && props.message.content.trim().length > 0"
      type="button"
      class="doctors-message-copy"
      aria-label="Copy response"
      @click="onCopy"
    >
      <DoctorsIcon name="copy" :size="14" />
      <span>Copy response</span>
    </button>

    <div
      v-if="isUser && props.attachedDocuments.length"
      class="doctors-message-attachments"
    >
      <span
        v-for="attachedDocument in props.attachedDocuments"
        :key="attachedDocument.id"
        class="doctors-message-attachment"
      >
        <span
          class="doctors-format-badge"
          :class="`format-${conversationDocumentFormatFamily({ documentType: attachedDocument.documentType })}`"
        >
          {{ attachedDocument.documentType }}
        </span>
        <span class="doctors-message-attachment-name">{{
          attachedDocument.documentName
        }}</span>
      </span>
    </div>

    <div
      v-if="!isUser && props.attachedDocuments.length"
      class="doctors-message-cited"
    >
      Answer used {{ props.attachedDocuments.length }}
      {{
        props.attachedDocuments.length === 1
          ? 'attached document'
          : 'attached documents'
      }}
    </div>

    <p v-if="props.statusNote" class="doctors-message-note">
      {{ props.statusNote }}
    </p>

    <DoctorsFollowUpQuestions
      v-if="!isUser"
      :questions="props.followUpQuestions"
      :disabled="props.isFollowUpDisabled"
      @ask="onAsk"
    />
  </div>
</template>

<style scoped lang="scss">
.doctors-message-bubble {
  max-width: 85%;
  padding: 0.875rem 1rem;
  border-radius: 0.875rem;
  font-size: 0.9375rem;
  line-height: 1.55;
}

.doctors-message-content {
  white-space: pre-wrap;
}

.doctors-message-copy {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  margin-top: 0.75rem;
  padding: 0.375rem 0.625rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.375rem;
  background: #fff;
  color: var(--medask-ink-700);
  cursor: pointer;
  font: inherit;
  font-size: 0.8125rem;
}

.doctors-message-copy:focus-visible {
  outline: 2px solid var(--medask-teal-500);
  outline-offset: 2px;
}

.doctors-message-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  margin-top: 0.625rem;
}

.doctors-message-attachment {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  max-width: 100%;
  padding: 0.1875rem 0.5rem;
  border-radius: 0.375rem;
  background-color: rgba(255, 255, 255, 0.14);
  font-size: 0.75rem;
}

.doctors-message-attachment-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-message-cited {
  display: inline-flex;
  margin-top: 0.625rem;
  padding: 0.25rem 0.5rem;
  border-radius: 999px;
  background-color: var(--medask-teal-50);
  color: var(--medask-teal-700);
  font-size: 0.75rem;
  font-weight: 600;
}

.doctors-message-prose {
  :deep(p) {
    margin: 0 0 0.75rem;
  }
  :deep(p:last-child) {
    margin-bottom: 0;
  }
  :deep(h1),
  :deep(h2),
  :deep(h3),
  :deep(h4) {
    margin: 1rem 0 0.5rem;
    font-weight: 700;
    line-height: 1.3;
  }
  :deep(h1) {
    font-size: 1.25rem;
  }
  :deep(h2) {
    font-size: 1.125rem;
  }
  :deep(h3) {
    font-size: 1rem;
  }
  :deep(ul),
  :deep(ol) {
    margin: 0 0 0.75rem;
    padding-left: 1.25rem;
  }
  :deep(li) {
    margin-bottom: 0.25rem;
  }
  :deep(li > p) {
    margin: 0;
  }
  :deep(strong) {
    font-weight: 700;
  }
  :deep(a) {
    color: var(--medask-blue-action);
    text-decoration: underline;
    word-break: break-word;
  }
  :deep(code) {
    padding: 0.1rem 0.3rem;
    border-radius: 0.35rem;
    background-color: var(--medask-ink-100);
    font-size: 0.85em;
  }
  :deep(pre) {
    margin: 0 0 0.75rem;
    padding: 0.75rem;
    border-radius: 0.5rem;
    background-color: var(--medask-ink-100);
    overflow-x: auto;
  }
  :deep(pre code) {
    padding: 0;
    background-color: transparent;
  }
  // The briefing (V3) synthesis prompt emits its Key Points summary as a
  // blockquote precisely so it renders as a highlight box at the top of the
  // answer — the visual anchor a scanning clinician lands on first.
  :deep(blockquote) {
    margin: 0 0 0.875rem;
    padding: 0.75rem 0.875rem;
    border: 1px solid var(--medask-teal-200, #b9dfdd);
    border-left: 3px solid var(--medask-teal-700, #0f766e);
    border-radius: 0.5rem;
    background-color: var(--medask-teal-50, #f0fbfa);
    color: var(--medask-ink-900);
  }
  :deep(blockquote > :last-child) {
    margin-bottom: 0;
  }
  :deep(blockquote ul) {
    margin-bottom: 0;
  }
  // Tables carry the comparative content in the briefing format (dose
  // schedules, risk tables). They must scroll rather than widen the bubble.
  :deep(table) {
    display: block;
    width: 100%;
    margin: 0 0 0.75rem;
    border-collapse: collapse;
    overflow-x: auto;
    font-size: 0.875rem;
  }
  :deep(th),
  :deep(td) {
    padding: 0.375rem 0.5rem;
    border: 1px solid var(--medask-ink-200);
    text-align: left;
  }
  :deep(thead th) {
    background-color: var(--medask-ink-100);
    font-weight: 700;
  }
}

.doctors-message-note {
  margin: 0.5rem 0 0;
  color: var(--medask-ink-500);
  font-size: 0.8125rem;
}
</style>
