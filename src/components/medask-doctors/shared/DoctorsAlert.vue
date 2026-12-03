<script setup lang="ts">
// Inline message inside a form, card or composer.
export type DoctorsAlertTone = 'error' | 'warning' | 'info' | 'success' | 'neutral'

const props = withDefaults(
  defineProps<{
    tone?: DoctorsAlertTone
    title?: string
  }>(),
  {
    tone: 'error',
    title: '',
  },
)
</script>

<template>
  <div
    class="doctors-alert"
    :class="`is-${props.tone}`"
    :role="props.tone === 'error' ? 'alert' : 'status'"
  >
    <span class="doctors-alert-icon">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <template v-if="props.tone === 'success'">
          <circle cx="12" cy="12" r="10" />
          <path d="M8 12l3 3 5-6" />
        </template>
        <template v-else-if="props.tone === 'warning'">
          <path d="M12 9v4M12 17h.01" />
          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        </template>
        <template v-else-if="props.tone === 'error'">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4M12 16h.01" />
        </template>
        <template v-else>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4M12 8h.01" />
        </template>
      </svg>
    </span>
    <div class="doctors-alert-copy">
      <p v-if="props.title" class="doctors-alert-title">{{ props.title }}</p>
      <div v-if="$slots.default" class="doctors-alert-body" :class="{ 'has-title': props.title }">
        <slot />
      </div>
    </div>
    <div v-if="$slots.action" class="doctors-alert-action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-alert {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-secondary);
}

.doctors-alert-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--text-tertiary);
}

.doctors-alert-copy {
  flex: 1;
  min-width: 60%;
}

.doctors-alert-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-alert-body {
  color: var(--text-tertiary);
  @include m.text-sm;

  &.has-title {
    margin-top: 2px;
  }

  :deep(a) {
    color: inherit;
    font-weight: 600;
    text-decoration: underline;
  }
}

.doctors-alert-action {
  flex-shrink: 0;
  align-self: center;

  // A small text button inside the alert (Retry, Try again).
  :deep(button) {
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--border-primary);
    border-radius: var(--radius-md);
    background-color: var(--bg-primary);
    color: var(--text-primary);
    box-shadow: var(--shadow-xs);
    font-weight: 600;
    white-space: nowrap;
    @include m.text-sm;

    &:hover {
      background-color: var(--bg-secondary);
    }
  }
}

.doctors-alert.is-error {
  border-color: color-mix(in srgb, var(--fg-error-primary) 30%, transparent);
  background-color: var(--bg-error-primary);

  .doctors-alert-icon { color: var(--fg-error-primary); }
  .doctors-alert-title,
  .doctors-alert-body { color: var(--text-error-primary); }
}

.doctors-alert.is-warning {
  border-color: color-mix(in srgb, var(--fg-warning-primary) 30%, transparent);
  background-color: var(--bg-warning-primary);

  .doctors-alert-icon { color: var(--fg-warning-primary); }
  .doctors-alert-title,
  .doctors-alert-body { color: var(--text-warning-primary); }
}

.doctors-alert.is-success {
  border-color: color-mix(in srgb, var(--fg-success-primary) 30%, transparent);
  background-color: var(--bg-success-primary);

  .doctors-alert-icon { color: var(--fg-success-primary); }
  .doctors-alert-title,
  .doctors-alert-body { color: var(--text-success-primary); }
}

.doctors-alert.is-info {
  background-color: var(--bg-info);

  .doctors-alert-icon { color: var(--text-info-icon); }
  .doctors-alert-body { color: var(--text-secondary); }
}

@include m.below-md {
  .doctors-alert-action {
    margin-left: 26px;
  }
}
</style>
