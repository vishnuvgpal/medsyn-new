<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    questions: string[]
    disabled?: boolean
  }>(),
  {
    disabled: false,
  },
)

const emit = defineEmits<{
  (event: 'ask', payload: { question: string }): void
}>()

function onAsk(question: string): void {
  if (props.disabled) {
    return
  }
  emit('ask', { question })
}
</script>

<template>
  <section
    v-if="props.questions.length"
    class="doctors-follow-ups"
    data-testid="doctors-follow-ups"
    aria-label="Suggested follow-up questions"
  >
    <p class="doctors-follow-ups-heading">Ask a follow up</p>
    <ul class="doctors-follow-ups-list">
      <li v-for="question in props.questions" :key="question">
        <button
          type="button"
          class="doctors-follow-up"
          data-testid="doctors-follow-up"
          :disabled="props.disabled"
          @click="onAsk(question)"
        >
          <span class="doctors-follow-up-chevron" aria-hidden="true">›</span>
          <span class="doctors-follow-up-text">{{ question }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.doctors-follow-ups {
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--medask-ink-200);
}

.doctors-follow-ups-heading {
  margin: 0 0 0.375rem;
  color: var(--medask-ink-500);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.doctors-follow-ups-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.doctors-follow-up {
  display: flex;
  gap: 0.5rem;
  width: 100%;
  padding: 0.375rem 0;
  border: 0;
  background: none;
  color: var(--medask-blue-action);
  font-size: 0.875rem;
  line-height: 1.45;
  text-align: left;
  cursor: pointer;

  &:hover:not(:disabled) .doctors-follow-up-text {
    text-decoration: underline;
  }

  &:disabled {
    color: var(--medask-ink-500);
    cursor: default;
  }
}

.doctors-follow-up-chevron {
  flex: 0 0 auto;
}
</style>
