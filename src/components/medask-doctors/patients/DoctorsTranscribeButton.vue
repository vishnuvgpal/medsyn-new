<script setup lang="ts">
import { useMedaskDoctorsTranscribeStore } from '@/stores/medaskDoctorsTranscribe'
import type { DoctorsTranscribeSource } from '@/types/medaskDoctorsPatients'

// Starts a consultation recording. Off while another recording is under way.
const props = withDefaults(
  defineProps<{
    patientId: string
    source: DoctorsTranscribeSource
    /** Shown in the recording panel, for example the patient's name. */
    label: string
    /**
     * 'outline' is the usual look, so it does not compete with the page's one filled button.
     * 'icon' is the small microphone used inside the question box.
     */
    variant?: 'solid' | 'outline' | 'icon'
    /** 'lg' is the full-height button used where transcribing is a main action. */
    size?: 'md' | 'lg'
    /** Where room is short on a phone, show "Transcribe" instead of the full label. */
    isShortOnPhone?: boolean
    /** Always show "Transcribe", for a narrow pop-up. The full name stays as the tooltip. */
    isShort?: boolean
  }>(),
  {
    variant: 'solid',
    size: 'md',
    isShortOnPhone: false,
    isShort: false,
  },
)

const transcribeStore = useMedaskDoctorsTranscribeStore()

function handleClick(): void {
  transcribeStore.start({ patientId: props.patientId, source: props.source, label: props.label })
}
</script>

<template>
  <button
    type="button"
    class="doctors-transcribe-button"
    :class="{
      'is-icon': props.variant === 'icon',
      'is-outline': props.variant === 'outline',
      'is-large': props.size === 'lg',
    }"
    :disabled="transcribeStore.isBusy"
    :title="props.variant === 'icon' || props.isShort ? 'Transcribe a consultation' : undefined"
    :aria-label="props.variant === 'icon' ? 'Transcribe a consultation' : undefined"
    @click="handleClick"
  >
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4" />
    </svg>
    <template v-if="props.variant !== 'icon'">
      <template v-if="props.isShort">Transcribe</template>
      <template v-else>
        <span :class="{ 'doctors-transcribe-button-long': props.isShortOnPhone }">Transcribe a consultation</span>
        <span v-if="props.isShortOnPhone" class="doctors-transcribe-button-short">Transcribe</span>
      </template>
    </template>
  </button>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-transcribe-button {
  @include m.button-primary;
  height: 36px;

  &:disabled {
    background-color: var(--button-primary-bg);
    color: var(--button-primary-fg);
    opacity: 0.4;
  }

  &.is-outline {
    @include m.button-secondary;
    height: 36px;
    border-color: var(--button-accent-border);
    color: var(--button-accent-fg);

    &:disabled {
      background-color: var(--bg-primary);
      color: var(--button-accent-fg);
      opacity: 0.4;
    }
  }

  &.is-large {
    height: 44px;
    padding: 0 18px;
  }

  &.is-icon {
    @include m.button-icon(32px);

    &:hover:not(:disabled) {
      color: var(--text-accent);
    }

    &:disabled {
      background-color: transparent;
      color: var(--text-tertiary);
    }
  }
}
.doctors-transcribe-button-short {
  display: none;
}

@include m.below-md {
  .doctors-transcribe-button-long {
    display: none;
  }

  .doctors-transcribe-button-short {
    display: inline;
  }
}
</style>
