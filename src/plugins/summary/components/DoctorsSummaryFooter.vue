<script setup lang="ts">
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'

const props = withDefaults(
  defineProps<{
    canExport?: boolean
    isCopied?: boolean
    isRegenerating?: boolean
    isDownloading?: boolean
  }>(),
  {
    canExport: false,
    isCopied: false,
    isRegenerating: false,
    isDownloading: false,
  },
)

const emit = defineEmits<{
  regenerate: []
  copy: []
  download: []
}>()
</script>

<template>
  <footer class="doctors-summary-footer">
    <button
      type="button"
      class="doctors-summary-action"
      :disabled="props.isRegenerating"
      @click="emit('regenerate')"
    >
      <DoctorsIcon name="refresh" :size="14" />
      <span>Regenerate</span>
    </button>

    <button
      type="button"
      class="doctors-summary-action"
      :disabled="!props.canExport"
      @click="emit('copy')"
    >
      <DoctorsIcon :name="props.isCopied ? 'check' : 'copy'" :size="14" />
      <span>{{ props.isCopied ? 'Copied' : 'Copy' }}</span>
    </button>

    <!-- A button, not an anchor. The access token lives in module memory,
         so a link navigation would arrive unauthenticated and the browser
         would save the 401 envelope as a file. -->
    <button
      type="button"
      class="doctors-summary-action"
      :disabled="!props.canExport || props.isDownloading"
      @click="emit('download')"
    >
      <DoctorsIcon name="download" :size="14" />
      <span>{{ props.isDownloading ? 'Preparing…' : 'Download PDF' }}</span>
    </button>
  </footer>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-summary-footer {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 16px 24px calc(16px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

/* Regenerate on the left; copy and download together on the right. */
.doctors-summary-action:first-child {
  margin-right: auto;
}

.doctors-summary-action {
  @include m.button-secondary;
  height: 40px;
  padding: 0 14px;
  @include m.text-sm;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
}

@include m.below-md {
  .doctors-summary-footer {
    flex-wrap: nowrap;
    padding-right: 16px;
    padding-left: 16px;
  }

  .doctors-summary-action {
    flex: 1 1 auto;
    padding: 0 8px;
  }

  .doctors-summary-action:first-child {
    margin-right: 0;
  }
}
</style>
