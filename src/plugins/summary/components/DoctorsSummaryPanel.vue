<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSummaryFooter from '@/plugins/summary/components/DoctorsSummaryFooter.vue'
import DoctorsSummarySection from '@/plugins/summary/components/DoctorsSummarySection.vue'
import { useClipboard } from '@/composables/useClipboard'
import type {
  DoctorsClinicalSummary,
  DoctorsClinicalSummarySection,
  DoctorsSummaryReviewGroup,
  DoctorsSummaryReviewPoint,
} from '@/types/medaskDoctors'

const props = withDefaults(
  defineProps<{
    summary: DoctorsClinicalSummary | null
    isOpen: boolean
    progressLabel?: string
    isDownloading?: boolean
    errorMessage?: string | null
  }>(),
  {
    progressLabel: 'Working through the conversation',
    isDownloading: false,
    errorMessage: null,
  },
)

const emit = defineEmits<{
  close: []
  summarise: []
  regenerate: []
  download: []
}>()

/** Shown with every note and carried into every copy: no compliance layer reviews a summary. */
const SUMMARY_DISCLOSURE: string =
  'This summary is not safety-reviewed the way individual answers are. AI summarisation can make mistakes. A conversation summarised can cover several topics, so please review it with an expert before using it.'

/** Heading of the points a source check left for a medical professional (27.a.6). */
const REVIEW_HEADING: string = 'To be reviewed by a medical professional'

const { copyText } = useClipboard()
const isCopied = ref<boolean>(false)

const status = computed<string | null>(() => props.summary?.status ?? null)
const isPending = computed<boolean>(() => status.value === 'pending')
const isReady = computed<boolean>(() => status.value === 'ready')
const hasFailed = computed<boolean>(() => status.value === 'failed')
const isEmpty = computed<boolean>(() => props.summary === null)
/** Nothing to show because reading it failed: offer a retry, never a new (paid) summary. */
const hasLoadError = computed<boolean>(() => isEmpty.value && props.errorMessage !== null)
/** A request failed while a note is on screen (download, regenerate, poll): keep the note, say so. */
const hasActionError = computed<boolean>(() => !isEmpty.value && props.errorMessage !== null)

const sections = computed<readonly DoctorsClinicalSummarySection[]>(
  () => props.summary?.sections ?? [],
)

const reviewPoints = computed<readonly DoctorsSummaryReviewPoint[]>(
  () => props.summary?.review_points ?? [],
)

/** Points about the conversation as a whole, listed first with no topic name. */
const generalReviewTexts = computed<readonly string[]>(() =>
  reviewPoints.value.filter((point) => point.topic_name === null).map((point) => point.text),
)

/** Points about one topic, grouped under its name in first-seen order. */
const topicReviewGroups = computed<readonly DoctorsSummaryReviewGroup[]>(() =>
  groupReviewPointsByTopic(reviewPoints.value),
)

const hasReviewPoints = computed<boolean>(() => reviewPoints.value.length > 0)

function groupReviewPointsByTopic(
  points: readonly DoctorsSummaryReviewPoint[],
): DoctorsSummaryReviewGroup[] {
  const textsByTopic: Map<string, string[]> = new Map()
  for (const point of points) {
    if (point.topic_name === null) {
      continue
    }
    const texts: string[] = textsByTopic.get(point.topic_name) ?? []
    texts.push(point.text)
    textsByTopic.set(point.topic_name, texts)
  }
  return Array.from(textsByTopic, ([topicName, texts]) => ({ topicName, texts }))
}

/** Render the review points as plain-text lines for the copied note. */
function buildReviewLines(): string[] {
  if (!hasReviewPoints.value) {
    return []
  }
  const lines: string[] = [REVIEW_HEADING]
  for (const text of generalReviewTexts.value) {
    lines.push(`- ${text}`)
  }
  for (const group of topicReviewGroups.value) {
    lines.push(group.topicName, ...group.texts.map((text) => `- ${text}`))
  }
  lines.push('')
  return lines
}

const subtitle = computed<string>((): string => {
  const summary: DoctorsClinicalSummary | null = props.summary
  if (summary === null || summary.topic_count === 0) {
    return 'Clinical summary'
  }
  return `${pluralise(summary.topic_count, 'topic')} · ${pluralise(summary.exchange_count, 'exchange')}`
})

function pluralise(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** Render the note as the plain text a doctor would paste into a record. */
function buildPlainText(): string {
  const lines: string[] = []
  for (const section of sections.value) {
    lines.push(section.title, section.body)
    for (const item of section.safety) {
      lines.push(`Safety: ${item}`)
    }
    lines.push('')
  }
  if (props.summary?.also_discussed) {
    lines.push(props.summary.also_discussed, '')
  }
  lines.push(...buildReviewLines())
  lines.push(SUMMARY_DISCLOSURE)
  return lines.join('\n').trim()
}

async function onCopy(): Promise<void> {
  const copied: boolean = await copyText(buildPlainText())
  if (!copied) {
    return
  }
  isCopied.value = true
  window.setTimeout((): void => {
    isCopied.value = false
  }, 2000)
}

/** Escape closes the dialog, as it does for every other dialog in the app. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.isOpen) {
    emit('close')
  }
}

onMounted((): void => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount((): void => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div
    class="doctors-summary-backdrop"
    :class="{ 'is-open': props.isOpen }"
    @click.self="emit('close')"
  >
  <aside
    class="doctors-summary-panel"
    :class="{ 'is-open': props.isOpen }"
    role="dialog"
    aria-modal="true"
    aria-label="Clinical summary"
  >
    <header class="doctors-summary-header">
      <div class="doctors-summary-header-row">
        <div>
          <div class="doctors-summary-title">Clinical summary</div>
          <div class="doctors-summary-subtitle">{{ subtitle }}</div>
        </div>
        <button
          type="button"
          class="doctors-summary-close"
          aria-label="Close summary"
          @click="emit('close')"
        >
          <DoctorsIcon name="close" :size="16" />
        </button>
      </div>
    </header>

    <div class="doctors-summary-body" tabindex="0" role="region" aria-label="Summary content">
      <p v-if="hasActionError" class="doctors-summary-error doctors-summary-error-banner" role="alert">
        {{ props.errorMessage }}
      </p>

      <div v-if="hasLoadError" class="doctors-summary-state doctors-summary-error" role="alert">
        <DoctorsIcon name="alert" :size="20" />
        <p class="doctors-summary-state-title">Could not load the summary</p>
        <p class="doctors-summary-state-detail">{{ props.errorMessage }}</p>
        <button type="button" class="doctors-summary-primary" @click="emit('summarise')">
          Try again
        </button>
      </div>

      <div v-else-if="isEmpty" class="doctors-summary-state">
        <DoctorsIcon name="list" :size="20" />
        <p class="doctors-summary-state-title">No summary yet</p>
        <p class="doctors-summary-state-detail">
          Turn this conversation into a clinical note, grouped by topic and
          written only from what the answers said.
        </p>
        <button type="button" class="doctors-summary-primary" @click="emit('summarise')">
          Summarise this conversation
        </button>
      </div>

      <div v-else-if="isPending" class="doctors-summary-state">
        <p class="doctors-summary-state-title">Generating</p>
        <p class="doctors-summary-state-detail">{{ props.progressLabel }}…</p>
        <div class="doctors-summary-skeleton" aria-hidden="true">
          <span v-for="line in 5" :key="line" class="doctors-summary-skeleton-line" />
        </div>
      </div>

      <div v-else-if="hasFailed" class="doctors-summary-state">
        <DoctorsIcon name="alert" :size="20" />
        <p class="doctors-summary-state-title">This summary did not pass its checks</p>
        <p class="doctors-summary-state-detail">
          Nothing that fails a check is shown, so there is no partial note to
          read. {{ props.summary?.failure_reason }}
        </p>
        <button type="button" class="doctors-summary-primary" @click="emit('regenerate')">
          Try again
        </button>
      </div>

      <div v-else-if="isReady" class="doctors-summary-content">
        <DoctorsSummarySection
          v-for="section in sections"
          :key="section.topic_id"
          :section="section"
        />

        <p v-if="props.summary?.also_discussed" class="doctors-summary-also-discussed">
          {{ props.summary.also_discussed }}
        </p>

        <section v-if="hasReviewPoints" class="doctors-summary-review" aria-label="Review points">
          <h3 class="doctors-summary-review-heading">{{ REVIEW_HEADING }}</h3>
          <ul v-if="generalReviewTexts.length > 0" class="doctors-summary-review-general">
            <li v-for="text in generalReviewTexts" :key="text">{{ text }}</li>
          </ul>
          <div
            v-for="group in topicReviewGroups"
            :key="group.topicName"
            class="doctors-summary-review-topic"
          >
            <div class="doctors-summary-review-topic-name">{{ group.topicName }}</div>
            <ul>
              <li v-for="text in group.texts" :key="text">{{ text }}</li>
            </ul>
          </div>
        </section>

        <p class="doctors-summary-disclosure" role="note">
          <DoctorsIcon name="alert" :size="14" />
          <span>{{ SUMMARY_DISCLOSURE }}</span>
        </p>
      </div>
    </div>

    <DoctorsSummaryFooter
      v-if="!isEmpty"
      :can-export="isReady"
      :is-copied="isCopied"
      :is-regenerating="isPending"
      :is-downloading="props.isDownloading"
      @regenerate="emit('regenerate')"
      @copy="onCopy"
      @download="emit('download')"
    />
  </aside>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

/* A dialog over the chat. On a phone it fills the screen. */
.doctors-summary-backdrop {
  display: none;
  z-index: 1300;
  @include m.overlay;

  &.is-open {
    display: grid;
    place-items: center;
  }
}

.doctors-summary-panel {
  display: none;
  flex-direction: column;
  width: min(600px, calc(100vw - 32px));
  max-height: min(760px, calc(100dvh - 48px));
  min-height: 0;
  overflow: hidden;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  @include m.raised-surface;

  &.is-open {
    display: flex;
  }
}

.doctors-summary-header {
  flex-shrink: 0;
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-summary-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.doctors-summary-title {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-lg;
}

.doctors-summary-subtitle {
  margin-top: 2px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-summary-close {
  flex-shrink: 0;
  @include m.button-icon(32px);
}

.doctors-summary-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 0 24px;
  overflow-x: hidden;
  overflow-y: auto;
  @include m.thin-scrollbar;
}

.doctors-summary-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 24px 0;
  color: var(--text-tertiary);
}

.doctors-summary-state-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-summary-state-detail {
  margin: 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-summary-error {
  color: var(--text-error-primary);
}

.doctors-summary-error .doctors-summary-state-detail {
  color: var(--text-error-primary);
}

.doctors-summary-error-banner {
  margin: 16px 0 0;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--text-error-primary) 30%, transparent);
  border-radius: var(--radius-md);
  background-color: var(--bg-error-primary);
  color: var(--text-error-primary);
  @include m.text-sm;
}

.doctors-summary-primary {
  margin-top: 10px;
  @include m.button-primary;
}

.doctors-summary-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  margin-top: 14px;
}

.doctors-summary-skeleton-line {
  height: 10px;
  @include m.skeleton;

  &:nth-child(3n) {
    width: 72%;
  }
}

.doctors-summary-also-discussed {
  margin: 0;
  padding: 14px 0 0;
  border-top: 1px solid var(--border-secondary);
  color: var(--text-tertiary);
  font-style: italic;
  @include m.text-sm;
}

.doctors-summary-review {
  margin: 16px 0 0;
  padding: 12px 14px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  background-color: var(--bg-secondary);
  color: var(--text-secondary);
  @include m.text-sm;

  ul {
    margin: 4px 0 0;
    padding-left: 18px;
  }
}

.doctors-summary-review-heading {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-summary-review-topic {
  margin-top: 10px;
}

.doctors-summary-review-topic-name {
  color: var(--text-primary);
  font-weight: 600;
}

.doctors-summary-disclosure {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 16px 0 20px;
  padding: 10px 12px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-md);
  color: var(--text-tertiary);
  @include m.text-xs;

  :deep(svg) {
    flex-shrink: 0;
    margin-top: 1px;
  }
}

@include m.below-md {
  .doctors-summary-panel {
    width: 100vw;
    height: 100dvh;
    max-height: none;
    border-radius: 0;
  }

  .doctors-summary-header {
    padding-top: calc(16px + env(safe-area-inset-top, 0px));
  }
}
</style>
