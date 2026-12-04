<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'

import { formatRecordingTime } from '@/lib/doctorsPatientForm'
import { useMedaskDoctorsTranscribeStore } from '@/stores/medaskDoctorsTranscribe'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

// Everything the doctor sees while a consultation is recorded: the microphone
// explanation, the recording panel (or its small pill), the wait while the
// audio becomes text, and the review before saving. Mounted once for the app,
// so a recording carries on while the doctor moves between screens.
const transcribeStore = useMedaskDoctorsTranscribeStore()
const uiStore = useMedaskDoctorsUiStore()
const { phase, label, isMinimised, isConfirmingDiscard, seconds, liveText, text, isSaving, isActive } =
  storeToRefs(transcribeStore)

const clock = computed<string>((): string => formatRecordingTime(seconds.value))
const isPaused = computed<boolean>((): boolean => phase.value === 'paused')

async function save(): Promise<void> {
  const saved: boolean = await transcribeStore.saveAsVisitNote()
  uiStore.showToast({
    message: saved ? 'Saved as a visit note' : 'The visit note could not be saved. Try again.',
  })
}
</script>

<template>
  <!-- Before the browser asks: say why the microphone is needed -->
  <div v-if="phase === 'permission'" class="doctors-transcribe-modal">
    <div class="doctors-transcribe-backdrop" />
    <div class="doctors-transcribe-card" role="dialog" aria-modal="true" aria-label="Allow the microphone">
      <div class="doctors-transcribe-badge">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="2" width="6" height="12" rx="3" />
          <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4" />
        </svg>
      </div>
      <p class="doctors-transcribe-title">Allow the microphone</p>
      <p class="doctors-transcribe-copy">
        MedSyn listens only while you record and turns the consultation into text for you to check. Your browser will ask for permission next.
      </p>
      <p class="doctors-transcribe-copy is-second">
        Tell the patient you are recording, and follow your local consent rules.
      </p>
      <div class="doctors-transcribe-actions">
        <button type="button" class="doctors-transcribe-secondary" @click="transcribeStore.discard()">Not now</button>
        <button type="button" class="doctors-transcribe-primary" @click="transcribeStore.allow()">Allow and start</button>
      </div>
    </div>
  </div>

  <div v-else-if="phase === 'denied'" class="doctors-transcribe-modal">
    <div class="doctors-transcribe-backdrop" />
    <div class="doctors-transcribe-card" role="alertdialog" aria-modal="true" aria-label="The microphone is blocked">
      <div class="doctors-transcribe-badge is-error">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="2" width="6" height="12" rx="3" />
          <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4" />
        </svg>
      </div>
      <p class="doctors-transcribe-title">The microphone is blocked</p>
      <p class="doctors-transcribe-copy">
        Your browser is not letting MedSyn use the microphone. Click the lock icon next to the address, set Microphone to Allow, then try again.
      </p>
      <div class="doctors-transcribe-actions">
        <button type="button" class="doctors-transcribe-secondary" @click="transcribeStore.discard()">Close</button>
        <button type="button" class="doctors-transcribe-primary" @click="transcribeStore.allow()">Try again</button>
      </div>
    </div>
  </div>

  <!-- Recording: the small pill -->
  <button
    v-if="isActive && isMinimised && !isConfirmingDiscard"
    type="button"
    class="doctors-transcribe-pill"
    :aria-label="isPaused ? `Recording paused at ${clock}. Open` : `Recording, ${clock}. Open`"
    @click="transcribeStore.expand()"
  >
    <span class="doctors-transcribe-dot" :class="{ 'is-paused': isPaused }" />
    <span class="doctors-transcribe-pill-label">{{ isPaused ? 'Paused' : 'Recording' }}</span>
    <span class="doctors-transcribe-pill-clock">{{ clock }}</span>
  </button>

  <!-- Recording: the open panel -->
  <div
    v-if="isActive && !isMinimised && !isConfirmingDiscard"
    class="doctors-transcribe-panel"
    role="region"
    aria-label="Consultation recording"
  >
    <div class="doctors-transcribe-panel-head">
      <span class="doctors-transcribe-dot is-large" :class="{ 'is-paused': isPaused }" />
      <div class="doctors-transcribe-panel-copy">
        <p class="doctors-transcribe-panel-title">{{ isPaused ? 'Paused' : 'Transcribing' }}</p>
        <p class="doctors-transcribe-panel-label">{{ label }}</p>
      </div>
      <span class="doctors-transcribe-panel-clock">{{ clock }}</span>
      <button type="button" class="doctors-transcribe-minimise" title="Minimise" aria-label="Minimise" @click="transcribeStore.minimise()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
    </div>
    <div class="doctors-transcribe-panel-body">
      <p v-if="liveText" class="doctors-transcribe-live">
        {{ liveText }}<span v-if="!isPaused" class="doctors-transcribe-caret" />
      </p>
      <p v-else class="doctors-transcribe-listening">{{ isPaused ? 'Paused. Nothing is being recorded.' : 'Listening…' }}</p>
    </div>
    <div class="doctors-transcribe-panel-foot">
      <button type="button" class="doctors-transcribe-ghost" @click="transcribeStore.askDiscard()">Discard</button>
      <span class="doctors-transcribe-spacer" />
      <button
        type="button"
        class="doctors-transcribe-secondary is-small"
        @click="isPaused ? transcribeStore.resume() : transcribeStore.pause()"
      >
        {{ isPaused ? 'Resume' : 'Pause' }}
      </button>
      <button type="button" class="doctors-transcribe-primary is-small" @click="transcribeStore.stop()">Stop</button>
    </div>
  </div>

  <div v-if="phase === 'processing' && !isConfirmingDiscard" class="doctors-transcribe-modal">
    <div class="doctors-transcribe-backdrop" />
    <div class="doctors-transcribe-card is-centred" role="status">
      <div class="doctors-transcribe-badge">
        <svg class="doctors-transcribe-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-6.2-8.56" />
        </svg>
      </div>
      <p class="doctors-transcribe-title">Turning the recording into text</p>
      <p class="doctors-transcribe-copy">{{ clock }} recorded · {{ label }}. This usually takes a few seconds.</p>
    </div>
  </div>

  <div v-if="phase === 'failed' && !isConfirmingDiscard" class="doctors-transcribe-modal">
    <div class="doctors-transcribe-backdrop" />
    <div class="doctors-transcribe-card" role="alertdialog" aria-modal="true" aria-label="The recording could not be turned into text">
      <div class="doctors-transcribe-badge is-error">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
      </div>
      <p class="doctors-transcribe-title">The recording could not be turned into text</p>
      <p class="doctors-transcribe-copy">The audio is still here. Try again, or discard it and dictate the note instead.</p>
      <div class="doctors-transcribe-actions">
        <button type="button" class="doctors-transcribe-secondary" @click="transcribeStore.askDiscard()">Discard</button>
        <button type="button" class="doctors-transcribe-primary" @click="transcribeStore.retry()">Try again</button>
      </div>
    </div>
  </div>

  <!-- Review before saving -->
  <div v-if="phase === 'review' && !isConfirmingDiscard" class="doctors-transcribe-modal">
    <div class="doctors-transcribe-backdrop" />
    <div class="doctors-transcribe-card is-wide" role="dialog" aria-modal="true" aria-label="Review the transcript">
      <div class="doctors-transcribe-review-head">
        <h3 class="doctors-transcribe-review-title">Review the transcript</h3>
        <p class="doctors-transcribe-review-sub">Dictation is not saved automatically. Check it before you save.</p>
      </div>
      <div class="doctors-transcribe-review-body">
        <textarea
          v-model="text"
          class="doctors-transcribe-review-text"
          aria-label="Transcript"
          :disabled="isSaving"
        />
        <p class="doctors-transcribe-review-meta">Recorded {{ clock }} · {{ label }}</p>
        <p class="doctors-transcribe-review-note">This will be saved as a visit note for this patient.</p>
      </div>
      <div class="doctors-transcribe-review-foot">
        <button type="button" class="doctors-transcribe-ghost is-medium" :disabled="isSaving" @click="transcribeStore.askDiscard()">
          Discard
        </button>
        <button
          type="button"
          class="doctors-transcribe-primary is-medium"
          :disabled="isSaving || text.trim() === ''"
          @click="save"
        >
          {{ isSaving ? 'Saving…' : 'Save as visit note' }}
        </button>
      </div>
    </div>
  </div>

  <div v-if="isConfirmingDiscard" class="doctors-transcribe-modal">
    <div class="doctors-transcribe-backdrop" />
    <div class="doctors-transcribe-card" role="alertdialog" aria-modal="true" aria-label="Discard this recording?">
      <div class="doctors-transcribe-danger">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
        </svg>
      </div>
      <p class="doctors-transcribe-title is-small">Discard this recording?</p>
      <p class="doctors-transcribe-copy is-tight">
        The {{ clock }} of audio and its text will be deleted. This cannot be undone.
      </p>
      <div class="doctors-transcribe-actions">
        <button type="button" class="doctors-transcribe-secondary" @click="transcribeStore.keep()">Keep it</button>
        <button type="button" class="doctors-transcribe-destructive" @click="transcribeStore.discard()">Discard</button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-transcribe-modal {
  position: fixed;
  inset: 0;
  z-index: 1300;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.doctors-transcribe-backdrop {
  position: absolute;
  inset: 0;
  background-color: var(--bg-overlay);
}

.doctors-transcribe-card {
  position: relative;
  width: 100%;
  max-width: 420px;
  padding: 24px;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  @include m.raised-surface;
  animation: doctors-fade-up 0.2s ease-out both;

  &.is-centred {
    text-align: center;

    .doctors-transcribe-badge {
      margin-inline: auto;
    }
  }

  &.is-wide {
    max-width: 512px;
    padding: 0;
  }
}

.doctors-transcribe-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
  border-radius: var(--radius-full);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);

  &.is-error {
    background-color: var(--bg-error-primary);
    color: var(--fg-error-primary);
  }
}

.doctors-transcribe-danger {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: 14px;
  border-radius: var(--radius-md);
  background-color: var(--bg-error-primary);
  color: var(--text-error-primary);
}

.doctors-transcribe-spin {
  animation: doctors-spin 0.9s linear infinite;
}

.doctors-transcribe-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-lg;

  &.is-small {
    @include m.text-md;
  }
}

.doctors-transcribe-copy {
  margin: 4px 0 0;
  color: var(--text-tertiary);
  @include m.text-sm;

  &.is-second {
    margin-top: 12px;
  }

  &.is-tight {
    margin-top: 6px;
  }
}

.doctors-transcribe-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 32px;
}

.doctors-transcribe-primary {
  @include m.button-primary(true);

  &.is-small {
    height: 36px;
    padding: 0 12px;
    @include m.text-sm;
  }

  &.is-medium {
    height: 40px;
    padding: 0 14px;
    @include m.text-sm;
  }
}

.doctors-transcribe-secondary {
  @include m.button-secondary(true);

  &.is-small {
    height: 36px;
    padding: 0 12px;
    @include m.text-sm;
  }
}

.doctors-transcribe-destructive {
  @include m.button-danger;
  height: var(--button-height-lg);
  padding: 0 16px;
  @include m.text-md;
}

.doctors-transcribe-ghost {
  @include m.button-base(36px, 12px);
  border: 0;
  background-color: transparent;
  color: var(--text-tertiary);

  &:hover:not(:disabled) {
    background-color: var(--bg-secondary);
  }

  &.is-medium {
    height: 40px;
    padding: 0 14px;
  }
}

// ── The dot that shows recording is live ─────────────────────────────
.doctors-transcribe-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background-color: var(--bg-error-solid);
  animation: doctors-transcribe-pulse 1.4s ease-in-out infinite;

  &.is-large {
    width: 10px;
    height: 10px;
  }

  &.is-paused {
    background-color: var(--n-400);
    animation: none;
  }
}

@keyframes doctors-transcribe-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }

  50% {
    opacity: 0.45;
    transform: scale(0.82);
  }
}

// ── Small pill, docked top right ─────────────────────────────────────
.doctors-transcribe-pill {
  position: fixed;
  top: 16px;
  right: 20px;
  z-index: 1250;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px 8px 12px;
  border: 0;
  border-radius: var(--radius-full);
  background-color: var(--bg-inverse);
  color: var(--text-inverse);
  box-shadow: var(--shadow-lg);
  @include m.raised-surface;
  animation: doctors-fade-up 0.22s ease-out both;
  @include m.focus-visible-ring;
}

.doctors-transcribe-pill-label {
  font-weight: 600;
  @include m.text-xs;
}

.doctors-transcribe-pill-clock {
  font-family: var(--font-mono, ui-monospace, monospace);
  opacity: 0.7;
  @include m.text-xs;
}

// ── Open panel, docked top right ─────────────────────────────────────
.doctors-transcribe-panel {
  position: fixed;
  top: 16px;
  right: 20px;
  z-index: 1250;
  width: 380px;
  max-width: calc(100vw - 40px);
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-lg);
  @include m.raised-surface;
  animation: doctors-fade-up 0.24s cubic-bezier(0.23, 1, 0.32, 1) both;
}

.doctors-transcribe-panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-tertiary);
}

.doctors-transcribe-panel-copy {
  flex: 1;
  min-width: 0;
}

.doctors-transcribe-panel-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-sm;
}

.doctors-transcribe-panel-label {
  margin: 0;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-xs;
}

.doctors-transcribe-panel-clock {
  color: var(--text-secondary);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-transcribe-minimise {
  @include m.button-icon(24px);
  border-radius: var(--radius-sm);
}

.doctors-transcribe-panel-body {
  max-height: 160px;
  padding: 12px 16px;
  overflow-y: auto;
}

.doctors-transcribe-live {
  margin: 0;
  color: var(--text-secondary);
  @include m.text-xs;
}

.doctors-transcribe-caret {
  display: inline-block;
  width: 2px;
  height: 12px;
  margin-left: 2px;
  border-radius: var(--radius-full);
  background-color: var(--bg-inverse);
  transform: translateY(2px);
}

.doctors-transcribe-listening {
  margin: 0;
  color: var(--text-tertiary);
  font-style: italic;
  @include m.text-xs;
}

.doctors-transcribe-panel-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--border-tertiary);
}

.doctors-transcribe-spacer {
  flex: 1;
}

// ── Review ───────────────────────────────────────────────────────────
.doctors-transcribe-review-head {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-tertiary);
}

.doctors-transcribe-review-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-transcribe-review-sub {
  margin: 2px 0 0;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-transcribe-review-body {
  padding: 16px 20px;
}

.doctors-transcribe-review-text {
  @include m.field-input(auto);
  display: block;
  min-height: 160px;
  padding: 12px 14px;
  resize: vertical;
}

.doctors-transcribe-review-meta {
  margin: 8px 0 0;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-transcribe-review-note {
  margin: 16px 0 0;
  color: var(--text-secondary);
  @include m.text-sm;
}

.doctors-transcribe-review-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid var(--border-tertiary);
}

@media (prefers-reduced-motion: reduce) {
  .doctors-transcribe-dot,
  .doctors-transcribe-spin,
  .doctors-transcribe-card,
  .doctors-transcribe-pill,
  .doctors-transcribe-panel {
    animation: none;
  }
}
</style>
