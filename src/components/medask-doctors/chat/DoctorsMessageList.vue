<script setup lang="ts">
import { useMarkdown } from '@/composables/useMarkdown'
import DoctorsMessageBubble from '@/components/medask-doctors/chat/DoctorsMessageBubble.vue'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { splitFollowUpQuestions } from '@/lib/followUpQuestions'
import type { DoctorsAnswerSections } from '@/lib/followUpQuestions'
import type {
  DoctorsConversationDocument,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'

const props = defineProps<{
  messages: readonly ReadonlyDoctorsMessage[]
}>()

const emit = defineEmits<{
  (event: 'ask', payload: { question: string }): void
  (event: 'copy', payload: { text: string }): void
  (event: 'retry', payload: { question: string }): void
}>()

const chatStore = useMedaskDoctorsChatStore()
const { render } = useMarkdown()

/**
 * Split an assistant turn into renderable body and follow-up questions.
 *
 * User turns are never parsed — a doctor who happens to type the heading
 * should see their own words, not a row of buttons.
 *
 * @param params.message - The message being rendered.
 * @returns The body to hand to markdown, plus any extracted questions.
 */
interface MessageOptions {
  readonly message: ReadonlyDoctorsMessage
}
function answerSections(params: MessageOptions): DoctorsAnswerSections {
  if (params.message.role !== 'assistant') {
    return { body: params.message.content, followUpQuestions: [] }
  }
  return splitFollowUpQuestions({ content: params.message.content })
}

/**
 * Return the clickable follow-ups for a turn, if it has settled.
 *
 * A half-streamed question would be submitted verbatim, and an interrupted
 * or failed turn's suggestions are not trustworthy — so both are suppressed.
 *
 * @param params.message - The message being rendered.
 * @returns Questions to render as buttons; empty while streaming or on failure.
 */
function followUpQuestionsFor(params: MessageOptions): string[] {
  if (params.message.status !== 'completed') {
    return []
  }
  return answerSections({ message: params.message }).followUpQuestions
}

function onAsk(payload: { question: string }): void {
  emit('ask', payload)
}

/** Forward a bubble's immutable response-copy payload unchanged. */
function onCopy(payload: { text: string }): void {
  emit('copy', payload)
}

/** Ask again with the question that this failed or interrupted answer belonged to. */
function onRetry(params: { index: number }): void {
  for (let cursor: number = params.index - 1; cursor >= 0; cursor -= 1) {
    const candidate: ReadonlyDoctorsMessage | undefined = props.messages[cursor]
    if (candidate?.role === 'user') {
      emit('retry', { question: candidate.content })
      return
    }
  }
}

function statusNote(params: MessageOptions): string {
  if (params.message.role !== 'assistant') {
    return ''
  }
  if (params.message.status === 'interrupted') {
    return 'This answer was interrupted before it finished.'
  }
  if (params.message.status === 'failed') {
    return 'This answer could not be completed.'
  }
  return ''
}

function attachedDocumentsFor(
  params: MessageOptions,
): DoctorsConversationDocument[] {
  return chatStore.documentsFor({
    conversationDocumentIds: params.message.attachedDocumentIds ?? [],
  })
}
</script>

<template>
  <div class="doctors-message-list" data-testid="doctors-message-list">
    <div
      v-for="(message, index) in props.messages"
      :key="message.id"
      class="doctors-message-row"
      :class="[
        `is-${message.role}`,
        message.status ? `is-${message.status}` : '',
      ]"
    >
      <DoctorsMessageBubble
        :message="message"
        :rendered-content="render(answerSections({ message }).body)"
        :status-note="statusNote({ message })"
        :attached-documents="attachedDocumentsFor({ message })"
        :follow-up-questions="followUpQuestionsFor({ message })"
        :is-follow-up-disabled="chatStore.isActiveConversationAwaitingAnswer"
        @ask="onAsk"
        @copy="onCopy"
        @retry="onRetry({ index })"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-message-list {
  display: flex;
  flex-direction: column;
}

.doctors-message-row {
  display: flex;
  min-width: 0;
}

.doctors-message-row.is-user {
  justify-content: flex-end;
  margin-bottom: 28px;
}

.doctors-message-row.is-assistant {
  margin-bottom: 36px;
}

.doctors-message-row.is-assistant:last-child {
  margin-bottom: 12px;
}

.is-user :deep(.doctors-message-bubble) {
  max-width: 75%;
}

.is-assistant :deep(.doctors-message-bubble) {
  width: 100%;
  min-width: 0;
}

@media (max-width: 767px) {
  .doctors-message-row.is-user {
    margin-bottom: 24px;
  }

  .is-user :deep(.doctors-message-bubble) {
    max-width: 85%;
  }
}
</style>
