import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { MedaskDoctorsApiError, medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import type { DoctorsClinicalSummary } from '@/types/medaskDoctors'

/**
 * Holds the current clinical summary snapshot and the request state around
 * it. Polling cadence belongs to `useConversationSummary`, not here: a store
 * that owns timers cannot be reasoned about from a component.
 */
export const useMedaskDoctorsSummaryStore = defineStore('medaskDoctorsSummary', () => {
  const summary = ref<DoctorsClinicalSummary | null>(null)
  const isLoading = ref<boolean>(false)
  const errorMessage = ref<string | null>(null)
  const isPanelOpen = ref<boolean>(false)
  const isDownloading = ref<boolean>(false)
  /** Bumped by the top-bar action; the panel component reacts to each bump. */
  const summariseRequests = ref<number>(0)

  const status = computed<string | null>(() => summary.value?.status ?? null)
  const isGenerating = computed<boolean>(() => summary.value?.status === 'pending')
  const isReady = computed<boolean>(() => summary.value?.status === 'ready')
  const hasFailed = computed<boolean>(() => summary.value?.status === 'failed')

  function openPanel(): void {
    isPanelOpen.value = true
  }

  function closePanel(): void {
    isPanelOpen.value = false
  }

  /**
   * Ask for the note from the top-bar action: open the panel and signal it.
   *
   * The action and the panel are separate components in separate plugin
   * slots; only the panel runs the fetch-or-generate and polling, so there
   * is a single poller to stop.
   */
  function requestSummarise(): void {
    isPanelOpen.value = true
    summariseRequests.value += 1
  }

  /**
   * Clear the snapshot when moving to another conversation.
   *
   * Without this, opening the panel on a second conversation briefly shows
   * the first conversation's note.
   */
  function reset(): void {
    summary.value = null
    isLoading.value = false
    errorMessage.value = null
  }

  /**
   * Start a generation and hold the pending row.
   *
   * @param conversationId - Conversation to summarise.
   */
  async function createSummary(conversationId: string): Promise<void> {
    isLoading.value = true
    errorMessage.value = null
    try {
      summary.value = await medaskDoctorsApiClient.summary.create(conversationId)
    } catch (error: unknown) {
      errorMessage.value = error instanceof Error ? error.message : 'Could not start the summary.'
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Replace the snapshot with the conversation's current generation.
   *
   * A 404 means this conversation has never been summarised, which is a
   * normal empty state rather than an error: the panel offers Summarise.
   *
   * @param conversationId - Conversation to read.
   */
  async function fetchSummary(conversationId: string): Promise<void> {
    isLoading.value = true
    errorMessage.value = null
    try {
      summary.value = await medaskDoctorsApiClient.summary.get(conversationId)
    } catch (error: unknown) {
      summary.value = null
      errorMessage.value = isNotFound(error) ? null : messageFor(error)
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Replace the snapshot without touching the loading flag.
   *
   * The poll composable calls this: a spinner that flickers on every poll
   * is worse than no spinner.
   *
   * @param conversationId - Conversation to read.
   */
  async function refreshSummary(conversationId: string): Promise<void> {
    try {
      summary.value = await medaskDoctorsApiClient.summary.get(conversationId)
      // A poll that succeeds again ends a transient outage; its banner goes with it.
      errorMessage.value = null
    } catch (error: unknown) {
      if (!isNotFound(error)) {
        errorMessage.value = messageFor(error)
      }
    }
  }

  /**
   * Download the summary as a PDF and hand it to the browser to save.
   *
   * Fetched rather than linked: the access token lives in module memory, so
   * a plain anchor navigation would arrive unauthenticated and the browser
   * would save the 401 envelope as a file.
   *
   * @param conversationId - Conversation to export.
   */
  async function downloadPdf(conversationId: string): Promise<void> {
    isDownloading.value = true
    errorMessage.value = null
    try {
      const file = await medaskDoctorsApiClient.summary.downloadPdf(conversationId)
      saveBlob({ blob: file.blob, filename: file.filename })
    } catch (error: unknown) {
      errorMessage.value = messageFor(error)
    } finally {
      isDownloading.value = false
    }
  }

  return {
    summary,
    isLoading,
    errorMessage,
    isPanelOpen,
    isDownloading,
    summariseRequests,
    status,
    isGenerating,
    isReady,
    hasFailed,
    openPanel,
    closePanel,
    requestSummarise,
    reset,
    createSummary,
    fetchSummary,
    refreshSummary,
    downloadPdf,
  }
})

/**
 * Hand a blob to the browser as a download.
 *
 * @param blob - The file bytes.
 * @param filename - Name to save it under.
 */
function saveBlob(params: { blob: Blob; filename: string }): void {
  const objectUrl: string = URL.createObjectURL(params.blob)
  const anchor: HTMLAnchorElement = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = params.filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(objectUrl)
}

function isNotFound(error: unknown): boolean {
  return error instanceof MedaskDoctorsApiError && error.status === 404
}

function messageFor(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not load the summary.'
}
