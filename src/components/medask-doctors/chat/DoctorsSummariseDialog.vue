<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useClipboard } from '@/composables/useClipboard'
import { useMarkdown } from '@/composables/useMarkdown'
import { printAsPdf } from '@/lib/printAsPdf'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type {
  DoctorsSummary,
  DoctorsSummaryFormat,
  DoctorsSummaryLanguage,
} from '@/types/medaskDoctors'

// "Summarise this chat": pick a format, wait while it is written, then read,
// copy or download it. The same dialog serves evidence chats and patient chats.
const props = defineProps<{
  conversationId: string
}>()

const emit = defineEmits<{
  close: []
}>()

interface FormatOption {
  format: DoctorsSummaryFormat
  name: string
  description: string
  notice?: string
}

const FORMAT_OPTIONS: readonly FormatOption[] = [
  {
    format: 'note',
    name: 'Note',
    description: 'A concise clinical summary of about 300 words. Good for a record note or for sharing with a colleague.',
  },
  {
    format: 'blog',
    name: 'Blog post',
    description: 'A longer educational piece of up to about 1,000 words. Good for a newsletter or a teaching session.',
  },
  {
    format: 'ppt',
    name: 'PPT with pointers',
    description: 'Structured slides, eight at most, one concept per slide. A starting point for a talk.',
    notice: 'MedSyn produces functional text slides. They are not designed for presentation.',
  },
]

const FORMAT_TITLES: Record<DoctorsSummaryFormat, string> = {
  note: 'Note',
  blog: 'Blog post',
  ppt: 'PowerPoint deck',
}

const WORKING_TITLES: Record<DoctorsSummaryFormat, string> = {
  note: 'Writing your note…',
  blog: 'Writing your blog post…',
  ppt: 'Building your slides…',
}

const LANGUAGES: readonly { code: DoctorsSummaryLanguage; label: string }[] = [
  { code: 'en', label: 'English (original)' },
  { code: 'hi', label: 'Hindi · हिन्दी' },
  { code: 'de', label: 'German · Deutsch' },
  { code: 'fr', label: 'French · Français' },
  { code: 'es', label: 'Spanish · Español' },
  { code: 'it', label: 'Italian · Italiano' },
]

const uiStore = useMedaskDoctorsUiStore()
const { copyText } = useClipboard()
const { render } = useMarkdown()

const phase = ref<'picker' | 'working' | 'ready' | 'failed'>('picker')
const format = ref<DoctorsSummaryFormat>('note')
const language = ref<DoctorsSummaryLanguage>('en')
const summary = ref<DoctorsSummary | null>(null)
const isLanguageMenuOpen = ref<boolean>(false)
const isDownloading = ref<boolean>(false)
let requestRevision: number = 0

const renderedSummary = computed<string>((): string =>
  summary.value?.content_md ? render(summary.value.content_md) : '',
)

const detail = computed<string>((): string => {
  if (!summary.value) return ''
  if (summary.value.format === 'ppt') {
    return `${summary.value.slide_count ?? 0} slides · Ready to download`
  }
  return `${summary.value.word_count ?? 0} words · Written from this chat`
})

const languageLabel = computed<string>((): string =>
  language.value === 'en'
    ? 'Translate'
    : (LANGUAGES.find((item): boolean => item.code === language.value)?.label.split(' · ')[0] ?? 'Translate'),
)

async function write(): Promise<void> {
  requestRevision += 1
  const revision: number = requestRevision
  phase.value = 'working'
  isLanguageMenuOpen.value = false
  try {
    const created: DoctorsSummary = await medaskDoctorsApiClient.summaries.create({
      conversationId: props.conversationId,
      format: format.value,
      language: language.value,
    })
    if (revision !== requestRevision) return
    summary.value = created
    phase.value = 'ready'
  } catch {
    if (revision !== requestRevision) return
    phase.value = 'failed'
  }
}

function pick(option: DoctorsSummaryFormat): void {
  format.value = option
  language.value = 'en'
  void write()
}

function pickLanguage(code: DoctorsSummaryLanguage): void {
  if (code === language.value) {
    isLanguageMenuOpen.value = false
    return
  }
  language.value = code
  void write()
}

function backToFormats(): void {
  requestRevision += 1
  summary.value = null
  phase.value = 'picker'
}

async function copySummary(): Promise<void> {
  const copied: boolean = await copyText(summary.value?.content_md ?? '')
  uiStore.showToast({ message: copied ? 'Summary copied to clipboard' : 'Unable to copy summary' })
}

async function downloadSlides(): Promise<void> {
  if (!summary.value || isDownloading.value) return
  isDownloading.value = true
  try {
    const file: Blob = await medaskDoctorsApiClient.summaries.getSlides({
      conversationId: props.conversationId,
      summaryId: summary.value.id,
    })
    const url: string = URL.createObjectURL(file)
    const link: HTMLAnchorElement = document.createElement('a')
    link.href = url
    link.download = 'MedSyn summary.pptx'
    link.click()
    URL.revokeObjectURL(url)
  } catch {
    uiStore.showToast({ message: 'The slides could not be downloaded. Try again.', tone: 'error' })
  } finally {
    isDownloading.value = false
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  if (isLanguageMenuOpen.value) {
    isLanguageMenuOpen.value = false
    return
  }
  emit('close')
}

onMounted((): void => {
  document.addEventListener('keydown', onKeydown)
})

onUnmounted((): void => {
  requestRevision += 1
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="doctors-summarise-root">
    <div class="doctors-summarise-backdrop" @click="emit('close')" />
    <div
      class="doctors-summarise"
      :class="{ 'is-wide': phase === 'ready' && format === 'blog' }"
      role="dialog"
      aria-modal="true"
      aria-label="Summarise this chat"
    >
      <!-- 1. Pick a format -->
      <template v-if="phase === 'picker'">
        <div class="doctors-summarise-head">
          <div>
            <h2 class="doctors-summarise-title">Summarise this chat</h2>
            <p class="doctors-summarise-sub">Pick a format. The summary is written from the whole conversation.</p>
          </div>
          <button type="button" class="doctors-summarise-close" aria-label="Close" @click="emit('close')">
            <DoctorsIcon name="close" :size="16" />
          </button>
        </div>
        <div class="doctors-summarise-body">
          <DoctorsAlert tone="warning">
            <strong>A note on summaries.</strong>
            Summaries work best for a conversation on a single topic. If this chat covered several topics, the summary may be incomplete or mix them.
          </DoctorsAlert>
          <div class="doctors-summarise-options">
            <button
              v-for="option in FORMAT_OPTIONS"
              :key="option.format"
              type="button"
              class="doctors-summarise-option"
              @click="pick(option.format)"
            >
              <span class="doctors-summarise-option-icon">
                <svg v-if="option.format === 'ppt'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2 3h20M4 3v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V3M12 16v5M8 21h8" />
                </svg>
                <DoctorsIcon v-else :name="option.format === 'blog' ? 'bookmark' : 'document'" :size="18" />
              </span>
              <span class="doctors-summarise-option-copy">
                <span class="doctors-summarise-option-name">{{ option.name }}</span>
                <span class="doctors-summarise-option-description">{{ option.description }}</span>
                <span v-if="option.notice" class="doctors-summarise-option-notice">{{ option.notice }}</span>
              </span>
              <DoctorsIcon name="arrow-right" :size="16" class="doctors-summarise-option-arrow" />
            </button>
          </div>
        </div>
        <div class="doctors-summarise-foot is-end">
          <button type="button" class="doctors-summarise-quiet" @click="emit('close')">Cancel</button>
        </div>
      </template>

      <!-- 2. Being written -->
      <div v-else-if="phase === 'working'" class="doctors-summarise-working" role="status">
        <span class="doctors-summarise-spinner" aria-hidden="true" />
        <p class="doctors-summarise-working-title">{{ WORKING_TITLES[format] }}</p>
        <p class="doctors-summarise-sub">This usually takes a few seconds.</p>
      </div>

      <!-- 3. Could not be written -->
      <template v-else-if="phase === 'failed'">
        <div class="doctors-summarise-head">
          <div>
            <h2 class="doctors-summarise-title">{{ FORMAT_TITLES[format] }}</h2>
          </div>
          <button type="button" class="doctors-summarise-close" aria-label="Close" @click="emit('close')">
            <DoctorsIcon name="close" :size="16" />
          </button>
        </div>
        <div class="doctors-summarise-body">
          <DoctorsAlert tone="error">The summary could not be written. Your chat is unchanged. Try again.</DoctorsAlert>
        </div>
        <div class="doctors-summarise-foot is-end">
          <button type="button" class="doctors-summarise-quiet" @click="backToFormats">Back</button>
          <button type="button" class="doctors-summarise-primary" @click="write">Try again</button>
        </div>
      </template>

      <!-- 4. Ready -->
      <template v-else-if="summary">
        <div class="doctors-summarise-head">
          <div>
            <h2 class="doctors-summarise-title">{{ FORMAT_TITLES[format] }}</h2>
            <p class="doctors-summarise-sub">{{ detail }}</p>
          </div>
          <button type="button" class="doctors-summarise-close" aria-label="Close" @click="emit('close')">
            <DoctorsIcon name="close" :size="16" />
          </button>
        </div>
        <div class="doctors-summarise-body is-scrolling">
          <DoctorsAlert v-if="language !== 'en'" tone="warning">
            <strong>AI-generated translation.</strong>
            Translation of medical terms is imperfect. Check clinical meaning, drug names and doses against the English original before clinical use.
          </DoctorsAlert>
          <template v-if="format === 'ppt'">
            <div class="doctors-summarise-slides">
              <span class="doctors-summarise-slides-icon">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2 3h20M4 3v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V3M12 16v5M8 21h8" />
                </svg>
              </span>
              <span>
                <span class="doctors-summarise-slides-title">{{ summary.slide_count ?? 0 }} slides ready</span>
                <span class="doctors-summarise-slides-copy">Structured text slides, one clinical concept per slide.</span>
              </span>
            </div>
            <p class="doctors-summarise-reminder">
              <strong>Reminder:</strong> MedSyn produces functional text slides. They are not designed for presentation.
            </p>
          </template>
          <!-- eslint-disable-next-line vue/no-v-html -- rendered by the same sanitising markdown renderer as answers -->
          <div v-else class="doctors-summarise-text medask-prose-answer" v-html="renderedSummary" />
        </div>
        <div class="doctors-summarise-foot">
          <div class="doctors-summarise-foot-group">
            <div class="doctors-summarise-language">
              <button
                type="button"
                class="doctors-summarise-action"
                :aria-expanded="isLanguageMenuOpen"
                @click="isLanguageMenuOpen = !isLanguageMenuOpen"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
                </svg>
                <span>{{ languageLabel }}</span>
              </button>
              <div v-if="isLanguageMenuOpen" class="doctors-summarise-language-menu" role="menu">
                <button
                  v-for="item in LANGUAGES"
                  :key="item.code"
                  type="button"
                  role="menuitemradio"
                  :aria-checked="item.code === language"
                  :class="{ 'is-on': item.code === language }"
                  @click="pickLanguage(item.code)"
                >
                  {{ item.label }}
                </button>
              </div>
            </div>
            <button type="button" class="doctors-summarise-action" @click="write">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15" />
              </svg>
              <span>Regenerate</span>
            </button>
          </div>
          <div class="doctors-summarise-foot-group">
            <template v-if="format !== 'ppt'">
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
            </template>
            <button
              v-else
              type="button"
              class="doctors-summarise-primary"
              :disabled="isDownloading"
              @click="downloadSlides"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              <span>Download PPT</span>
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
  transform: translate(-50%, -50%);

  &.is-wide {
    width: 780px;
  }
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

.doctors-summarise-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 18px;
}

.doctors-summarise-option {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  width: 100%;
  padding: 16px;
  border: 1.5px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  text-align: left;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  @include m.focus-visible-ring;

  &:hover {
    border-color: var(--border-accent);
    background-color: var(--bg-accent-subtle);

    .doctors-summarise-option-icon,
    .doctors-summarise-option-arrow {
      color: var(--text-accent);
    }
  }
}

.doctors-summarise-option-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-xl);
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.doctors-summarise-option-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.doctors-summarise-option-name {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-summarise-option-description {
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-summarise-option-notice {
  margin-top: 8px;
  padding: 8px 12px;
  border-left: 3px solid var(--bg-accent);
  border-radius: var(--radius-md);
  background-color: var(--bg-secondary);
  color: var(--text-secondary);
  @include m.text-xs;
}

.doctors-summarise-option-arrow {
  flex-shrink: 0;
  margin-top: 10px;
  color: var(--text-quaternary);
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

.doctors-summarise-body.is-scrolling > :deep(.doctors-alert) {
  margin-bottom: 18px;
}

.doctors-summarise-slides {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px;
  border: 1px solid var(--border-accent-subtle);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-accent-subtle);
}

.doctors-summarise-slides-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  color: var(--text-accent);
}

.doctors-summarise-slides-title {
  display: block;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-summarise-slides-copy {
  display: block;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-summarise-reminder {
  margin: 16px 0 0;
  padding: 12px 14px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-secondary);
  color: var(--text-secondary);
  @include m.text-xs;

  strong {
    color: var(--text-primary);
    font-weight: 600;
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

.doctors-summarise-language {
  position: relative;
}

.doctors-summarise-language-menu {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 1;
  min-width: 200px;
  padding: 4px;
  @include m.menu-panel;

  button {
    display: block;
    width: 100%;
    padding: 8px 12px;
    border: 0;
    border-radius: var(--radius-md);
    background-color: transparent;
    color: var(--text-secondary);
    text-align: left;
    @include m.text-sm;

    &:hover {
      background-color: var(--bg-secondary);
      color: var(--text-primary);
    }

    &.is-on {
      background-color: var(--bg-accent-subtle);
      color: var(--text-accent);
      font-weight: 600;
    }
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
