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
          <span class="doctors-follow-up-text">{{ question }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-follow-ups {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border-secondary);
}

.doctors-follow-ups-heading {
  margin: 0 0 6px;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-follow-ups-list {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    max-width: 100%;
  }
}

.doctors-follow-up {
  padding: 6px 0;
  border: 0;
  background: none;
  color: var(--text-link);
  text-align: left;
  text-underline-offset: 2px;
  @include m.text-md;

  &:hover:not(:disabled) {
    text-decoration: underline;
  }

  &:disabled {
    color: var(--text-quaternary);
  }
}
</style>
