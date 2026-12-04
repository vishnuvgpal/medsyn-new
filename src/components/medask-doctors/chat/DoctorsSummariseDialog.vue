<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useClipboard } from '@/composables/useClipboard'
import { useMarkdown } from '@/composables/useMarkdown'
import { printAsPdf } from '@/lib/printAsPdf'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsSummary } from '@/types/medaskDoctors'

// "Summarise this chat": opening it starts the summary straight away. There
// are no formats to pick and no translation. The doctor waits, then reads,
// copies, saves as PDF or asks for it again.
const props = defineProps<{
  conversationId: string
}>()

const emit = defineEmits<{
  close: []
}>()

const uiStore = useMedaskDoctorsUiStore()
const { copyText } = useClipboard()
const { render } = useMarkdown()

const phase = ref<'working' | 'ready' | 'failed'>('working')
const summary = ref<DoctorsSummary | null>(null)
let requestRevision: number = 0

const renderedSummary = computed<string>((): string => (summary.value ? render(summary.value.content_md) : ''))

async function write(): Promise<void> {
  requestRevision += 1
  const revision: number = requestRevision
  phase.value = 'working'
  try {
    const created: DoctorsSummary = await medaskDoctorsApiClient.summaries.create({
      conversationId: props.conversationId,
    })
    if (revision !== requestRevision) return
    summary.value = created
    phase.value = 'ready'
  } catch {
    if (revision !== requestRevision) return
    phase.value = 'failed'
  }
}

async function copySummary(): Promise<void> {
  const copied: boolean = await copyText(summary.value?.content_md ?? '')
  uiStore.showToast({ message: copied ? 'Summary copied to clipboard' : 'Unable to copy summary' })
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') emit('close')
}

onMounted((): void => {
  document.addEventListener('keydown', onKeydown)
  void write()
})

onUnmounted((): void => {
  requestRevision += 1
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="doctors-summarise-root">
    <div class="doctors-summarise-backdrop" @click="emit('close')" />
    <div class="doctors-summarise" role="dialog" aria-modal="true" aria-label="Summary of this chat">
      <!-- Being written -->
      <div v-if="phase === 'working'" class="doctors-summarise-working" role="status">
        <span class="doctors-summarise-spinner" aria-hidden="true" />
        <p class="doctors-summarise-working-title">Summarising this chat…</p>
        <p class="doctors-summarise-sub">This usually takes a few seconds.</p>
      </div>

      <!-- Could not be written -->
      <template v-else-if="phase === 'failed'">
        <div class="doctors-summarise-head">
          <div>
            <h2 class="doctors-summarise-title">Summary</h2>
          </div>
          <button type="button" class="doctors-summarise-close" aria-label="Close" @click="emit('close')">
            <DoctorsIcon name="close" :size="16" />
          </button>
        </div>
        <div class="doctors-summarise-body">
          <DoctorsAlert tone="error">The summary could not be written. Your chat is unchanged. Try again.</DoctorsAlert>
        </div>
        <div class="doctors-summarise-foot is-end">
          <button type="button" class="doctors-summarise-quiet" @click="emit('close')">Close</button>
          <button type="button" class="doctors-summarise-primary" @click="write">Try again</button>
        </div>
      </template>

      <!-- Ready -->
      <template v-else-if="summary">
        <div class="doctors-summarise-head">
          <div>
            <h2 class="doctors-summarise-title">Summary</h2>
            <p class="doctors-summarise-sub">{{ summary.word_count }} words · Written from this chat</p>
          </div>
          <button type="button" class="doctors-summarise-close" aria-label="Close" @click="emit('close')">
            <DoctorsIcon name="close" :size="16" />
          </button>
        </div>
        <div class="doctors-summarise-body is-scrolling">
          <!-- eslint-disable-next-line vue/no-v-html -- rendered by the same sanitising markdown renderer as answers -->
          <div class="doctors-summarise-text medask-prose-answer" v-html="renderedSummary" />
        </div>
        <div class="doctors-summarise-foot">
          <button type="button" class="doctors-summarise-action" @click="write">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15" />
            </svg>
            <span>Regenerate</span>
          </button>
          <div class="doctors-summarise-foot-group">
            <button type="button" class="doctors-summarise-action" @click="copySummary">
              <DoctorsIcon name="copy" :size="14" />
              <span>Copy</span>
            </button>
            <button type="button" class="doctors-summarise-action" title="Save as PDF" @click="printAsPdf({ part: 'summary' })">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              <span>PDF</span>
            </button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-summarise-backdrop {
  @include m.overlay;
  z-index: 1200;
}

.doctors-summarise {
  position: fixed;
  top: 50%;
  left: 50%;
  z-index: 1201;
  display: flex;
  flex-direction: column;
  width: 640px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 60px);
  overflow: hidden;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  @include m.raised-surface;
  transform: translate(-50%, -50%);
}

.doctors-summarise-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--border-secondary);
}

.doctors-summarise-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.01em;
  @include m.text-lg;
}

.doctors-summarise-sub {
  margin: 2px 0 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-summarise-close {
  @include m.button-icon(32px);
  flex-shrink: 0;
  border: 0;
}

.doctors-summarise-body {
  flex: 1;
  min-height: 0;
  padding: 20px 24px;

  &.is-scrolling {
    overflow-y: auto;
    @include m.thin-scrollbar;
  }
}









.doctors-summarise-working {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 64px 24px;
  text-align: center;
}

.doctors-summarise-spinner {
  width: 40px;
  height: 40px;
  margin-bottom: 10px;
  border: 3px solid var(--border-secondary);
  border-top-color: var(--bg-accent);
  border-radius: var(--radius-full);
  animation: doctors-summarise-spin 0.9s linear infinite;
}

@keyframes doctors-summarise-spin {
  to {
    transform: rotate(360deg);
  }
}

.doctors-summarise-working-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-summarise-text {
  :deep(> :first-child) {
    margin-top: 0;
  }
}






.doctors-summarise-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 24px;
  border-top: 1px solid var(--border-secondary);

  &.is-end {
    justify-content: flex-end;
  }
}

.doctors-summarise-foot-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.doctors-summarise-action {
  @include m.button-secondary;
  height: 36px;
  padding: 0 12px;
  gap: 6px;
}

.doctors-summarise-primary {
  @include m.button-primary;
  height: 36px;
  padding: 0 12px;
  gap: 6px;
}

.doctors-summarise-quiet {
  @include m.button-base(36px, 12px);
  border: 1px solid transparent;
  background-color: transparent;
  color: var(--text-secondary);

  &:hover {
    background-color: var(--bg-tertiary);
  }
}



@include m.below-md {
  .doctors-summarise-head,
  .doctors-summarise-body,
  .doctors-summarise-foot {
    padding-right: 16px;
    padding-left: 16px;
  }
}
</style>
