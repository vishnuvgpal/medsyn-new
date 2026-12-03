<script setup lang="ts">
import { computed } from 'vue'

import type {
  DoctorsConversationDocument,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
import { conversationDocumentFormatFamily } from '@/lib/conversationDocumentFormats'
import DoctorsFollowUpQuestions from '@/components/medask-doctors/chat/DoctorsFollowUpQuestions.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'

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
  (event: 'retry'): void
}>()

const isUser: boolean = props.message.role === 'user'
/** Nothing to frame until the answer has text or a note (for example while it is still being prepared). */
const hasAnswerBody = computed<boolean>(
  (): boolean => props.message.content.trim().length > 0 || Boolean(props.statusNote),
)

function onAsk(payload: { question: string }): void {
  emit('ask', payload)
}

/** Emit this assistant response's original Markdown content for copying. */
function onCopy(): void {
  emit('copy', { text: props.message.content })
}
</script>

<template>
  <div class="doctors-message-bubble" :class="isUser ? 'is-user' : 'is-assistant'">
    <div v-if="!isUser" class="doctors-message-author">
      <span class="doctors-message-avatar"><DoctorsLogo variant="mark" :height="18" /></span>
      <span class="doctors-message-author-name">MedSyn</span>
    </div>
    <!-- An answer sits in a bordered block, so each one reads as a unit. A question does not. -->
    <div :class="isUser ? 'doctors-message-question' : { 'doctors-message-card': hasAnswerBody }">
    <div
      v-if="!isUser && props.message.content"
      class="doctors-message-prose medask-prose-answer"
      v-html="props.renderedContent"
    />
    <div v-else-if="props.message.content" class="doctors-message-content">
      {{ props.message.content }}
    </div>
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
    <DoctorsAlert
      v-if="props.statusNote"
      class="doctors-message-alert"
      :tone="props.message.status === 'failed' ? 'error' : 'warning'"
      :title="props.statusNote"
    >
      <template #action>
        <button type="button" class="doctors-message-retry" @click="emit('retry')">Retry</button>
      </template>
    </DoctorsAlert>
    <p v-if="props.statusNote" class="doctors-message-note visually-hidden">
      {{ props.statusNote }}
    </p>
    <button
      v-if="!isUser && props.message.content.trim().length > 0 && props.message.status !== 'streaming'"
      type="button"
      class="doctors-message-copy"
      aria-label="Copy response"
      @click="onCopy"
    >
      <DoctorsIcon name="copy" :size="14" />
      <span>Copy response</span>
    </button>
    <div
      v-if="!isUser && props.attachedDocuments.length"
      class="doctors-message-cited"
    >
      <DoctorsIcon name="document" :size="13" />
      Answer used {{ props.attachedDocuments.length }}
      {{
        props.attachedDocuments.length === 1
          ? 'attached document'
          : 'attached documents'
      }}
    </div>
    <DoctorsFollowUpQuestions
      v-if="!isUser"
      :questions="props.followUpQuestions"
      :disabled="props.isFollowUpDisabled"
      @ask="onAsk"
    />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-message-bubble {
  min-width: 0;
}

.doctors-message-question {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

// The answer block: a border around the whole answer, its Copy button and its follow-ups.
.doctors-message-card {
  padding: 20px 24px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);

  @include m.below-md {
    padding: 16px;
  }
}

.doctors-message-author {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.doctors-message-avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-full);
  background-color: var(--bg-primary);
}

.doctors-message-author-name {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

// The question the doctor asked.
.doctors-message-content {
  padding: 10px 16px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  border-bottom-right-radius: 4px;
  background-color: var(--bg-secondary);
  color: var(--text-primary);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  @include m.text-md;
}

// The answer. Its text styles live in main.scss (.medask-prose-answer).
.doctors-message-prose {
  min-width: 0;
  // Wide tables scroll sideways inside the answer.
  overflow-x: auto;
  overflow-wrap: break-word;
}

.doctors-message-attachments {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 8px;
}

.doctors-message-attachment {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 4px 8px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  font-weight: 500;
  @include m.text-xs;
}

.doctors-format-badge {
  padding: 0 4px;
  border-radius: var(--radius-xs);
  background-color: var(--format-txt-bg);
  color: var(--format-txt-fg);
  font-size: 10px;
  line-height: 16px;
  font-weight: 700;
  text-transform: uppercase;

  &.format-pdf { background-color: var(--format-pdf-bg); color: var(--format-pdf-fg); }
  &.format-doc { background-color: var(--format-doc-bg); color: var(--format-doc-fg); }
  &.format-img { background-color: var(--format-img-bg); color: var(--format-img-fg); }
}

.doctors-message-attachment-name {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-message-alert {
  margin-top: 4px;
}

.doctors-message-copy {
  margin-top: 20px;
  @include m.button-secondary;
  height: 36px;
  padding: 0 12px;
  gap: 6px;
}

.doctors-message-cited {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 16px;
  color: var(--text-tertiary);
  font-weight: 500;
  @include m.text-xs;
}

@media (max-width: 767px) {
  .doctors-message-content {
    @include m.text-sm;
  }
}
</style>
