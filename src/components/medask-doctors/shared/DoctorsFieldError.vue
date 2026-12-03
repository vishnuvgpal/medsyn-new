<script setup lang="ts">
// The line under a field that says what is wrong with it.
</script>

<template>
  <p class="doctors-field-error" role="alert">
    <svg
      class="doctors-field-error-icon"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
    <span><slot /></span>
  </p>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-field-error {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 6px 0 0;
  color: var(--text-error-primary);
  @include m.text-sm;
}

.doctors-field-error-icon {
  flex-shrink: 0;
  margin-top: 3px;
  color: var(--fg-error-primary);
}
</style>
