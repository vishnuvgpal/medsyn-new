<script setup lang="ts">
import { onUnmounted, watch } from 'vue'

import DoctorsSummaryPanel from '@/plugins/summary/components/DoctorsSummaryPanel.vue'
import { useConversationSummary } from '@/plugins/summary/composables/useConversationSummary'
import { useMedaskDoctorsSummaryStore } from '@/plugins/summary/stores/medaskDoctorsSummary'

const props = defineProps<{
  conversationId: string
}>()

const summaryStore = useMedaskDoctorsSummaryStore()
const {
  progressLabel,
  start: startSummary,
  poll: pollSummary,
  stop: stopSummary,
} = useConversationSummary()

watch(
  (): number => summaryStore.summariseRequests,
  async (): Promise<void> => {
    await summarise()
  },
)

watch(
  (): string => props.conversationId,
  (): void => {
    // Without this, opening the panel on the next conversation briefly shows
    // the previous conversation's note.
    stopSummary()
    summaryStore.reset()
    summaryStore.closePanel()
  },
)

/**
 * Show the note for this conversation.
 *
 * Reads what already exists before generating: a doctor who reopens the
 * panel wants the note they already paid for, not a second one. A failed
 * read is not "no summary yet": it shows the error and starts nothing, so
 * an outage never turns into a paid generation (MR !108 item 8).
 */
async function summarise(): Promise<void> {
  summaryStore.openPanel()
  await summaryStore.fetchSummary(props.conversationId)
  if (summaryStore.errorMessage !== null) {
    return
  }
  if (summaryStore.summary === null) {
    await startSummary(props.conversationId)
    return
  }
  if (summaryStore.isGenerating) {
    pollSummary(props.conversationId)
  }
}

/** Generate a fresh note, replacing the one on screen. */
async function regenerate(): Promise<void> {
  await startSummary(props.conversationId)
}

/** Fetch the PDF with the bearer token, then hand it to the browser. */
async function downloadPdf(): Promise<void> {
  await summaryStore.downloadPdf(props.conversationId)
}

function close(): void {
  stopSummary()
  summaryStore.closePanel()
}

onUnmounted((): void => {
  stopSummary()
})
</script>

<template>
  <DoctorsSummaryPanel
    :summary="summaryStore.summary"
    :is-open="summaryStore.isPanelOpen"
    :progress-label="progressLabel"
    :is-downloading="summaryStore.isDownloading"
    :error-message="summaryStore.errorMessage"
    @close="close"
    @summarise="summarise"
    @regenerate="regenerate"
    @download="downloadPdf"
  />
</template>
