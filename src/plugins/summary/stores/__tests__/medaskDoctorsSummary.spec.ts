import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { MedaskDoctorsApiError, medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsSummaryStore } from '@/plugins/summary/stores/medaskDoctorsSummary'
import type { DoctorsClinicalSummary } from '@/types/medaskDoctors'

function summaryRow(overrides: Partial<DoctorsClinicalSummary> = {}): DoctorsClinicalSummary {
  return {
    id: 'summary-1',
    conversation_id: 'conv-1',
    status: 'pending',
    sections: null,
    also_discussed: null,
    failure_reason: null,
    topic_count: 0,
    exchange_count: 0,
    review_points: [],
    started_at: '2026-10-15T10:00:00.000Z',
    completed_at: null,
    created_at: '2026-10-15T10:00:00.000Z',
    ...overrides,
  }
}

describe('useMedaskDoctorsSummaryStore', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('holds the pending row returned by create', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())

    const store = useMedaskDoctorsSummaryStore()
    await store.createSummary('conv-1')

    expect(store.summary?.id).toBe('summary-1')
    expect(store.isGenerating).toBe(true)
    expect(store.isLoading).toBe(false)
  })

  it('replaces the snapshot when the generation settles', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockResolvedValue(summaryRow())
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(
      summaryRow({
        status: 'ready',
        sections: [
          { topic_id: 'T1', title: 'Anticoagulation', body: 'Body.', safety: [] },
        ],
        completed_at: '2026-10-15T10:00:30.000Z',
      }),
    )

    const store = useMedaskDoctorsSummaryStore()
    await store.createSummary('conv-1')
    await store.refreshSummary('conv-1')

    expect(store.isReady).toBe(true)
    expect(store.summary?.sections).toHaveLength(1)
  })

  it('surfaces a failed generation with its reason', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(
      summaryRow({ status: 'failed', failure_reason: 'vocabulary: planted dose' }),
    )

    const store = useMedaskDoctorsSummaryStore()
    await store.fetchSummary('conv-1')

    expect(store.hasFailed).toBe(true)
    expect(store.summary?.failure_reason).toBe('vocabulary: planted dose')
  })

  it('treats a never-summarised conversation as empty, not as an error', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockRejectedValue(
      new MedaskDoctorsApiError({ message: 'No summary for this conversation', status: 404, code: null }),
    )

    const store = useMedaskDoctorsSummaryStore()
    await store.fetchSummary('conv-1')

    expect(store.summary).toBeNull()
    expect(store.errorMessage).toBeNull()
    expect(store.isLoading).toBe(false)
  })

  it('sets an error message and clears loading when the request fails', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockRejectedValue(
      new Error('Service unavailable'),
    )

    const store = useMedaskDoctorsSummaryStore()
    await store.createSummary('conv-1')

    expect(store.errorMessage).toBe('Service unavailable')
    expect(store.isLoading).toBe(false)
  })

  it('does not flicker the loading flag while polling', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(summaryRow())

    const store = useMedaskDoctorsSummaryStore()
    await store.refreshSummary('conv-1')

    expect(store.isLoading).toBe(false)
    expect(store.summary?.id).toBe('summary-1')
  })

  it('clears a poll error once a later poll succeeds', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get')
      .mockRejectedValueOnce(new MedaskDoctorsApiError({ message: 'Gateway timeout', status: 504, code: null }))
      .mockResolvedValueOnce(summaryRow({ status: 'ready', sections: [] }))

    const store = useMedaskDoctorsSummaryStore()
    await store.refreshSummary('conv-1')
    expect(store.errorMessage).toBe('Gateway timeout')
    await store.refreshSummary('conv-1')

    expect(store.errorMessage).toBeNull()
    expect(store.isReady).toBe(true)
  })

  it('clears the snapshot on reset so another conversation starts empty', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(
      summaryRow({ status: 'ready', sections: [] }),
    )

    const store = useMedaskDoctorsSummaryStore()
    await store.fetchSummary('conv-1')
    store.reset()

    expect(store.summary).toBeNull()
    expect(store.errorMessage).toBeNull()
  })

  it('opens and closes the panel', (): void => {
    const store = useMedaskDoctorsSummaryStore()

    store.openPanel()
    expect(store.isPanelOpen).toBe(true)

    store.closePanel()
    expect(store.isPanelOpen).toBe(false)
  })

  it('downloads the PDF through the authenticated client', async (): Promise<void> => {
    const downloadPdf = vi
      .spyOn(medaskDoctorsApiClient.summary, 'downloadPdf')
      .mockResolvedValue({
        blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
        filename: 'clinical-summary-conv-1.pdf',
      })
    const click = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click)
    URL.createObjectURL = vi.fn().mockReturnValue('blob:fake')
    URL.revokeObjectURL = vi.fn()

    const store = useMedaskDoctorsSummaryStore()
    await store.downloadPdf('conv-1')

    expect(downloadPdf).toHaveBeenCalledWith('conv-1')
    expect(click).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake')
    expect(store.isDownloading).toBe(false)
  })

  it('surfaces a download failure instead of saving an error envelope', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'downloadPdf').mockRejectedValue(
      new MedaskDoctorsApiError({ message: 'Session expired. Please sign in again.', status: 401, code: null }),
    )

    const store = useMedaskDoctorsSummaryStore()
    await store.downloadPdf('conv-1')

    expect(store.errorMessage).toBe('Session expired. Please sign in again.')
    expect(store.isDownloading).toBe(false)
  })
})
