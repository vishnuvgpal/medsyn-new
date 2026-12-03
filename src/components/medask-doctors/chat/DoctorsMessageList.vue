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
      v-for="message in props.messages"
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
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-message-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  max-width: 51.25rem;
  margin: 0 auto;
}

.doctors-message-row {
  display: flex;

  &.is-user {
    justify-content: flex-end;
  }

  &.is-assistant {
    justify-content: flex-start;
  }
}

.is-user :deep(.doctors-message-bubble) {
  background-color: var(--medask-navy-800, #14233f);
  color: #fff;
}

.is-assistant :deep(.doctors-message-bubble) {
  border: 1px solid var(--medask-ink-200);
  background-color: #fff;
  color: var(--medask-ink-900);
}
</style>
