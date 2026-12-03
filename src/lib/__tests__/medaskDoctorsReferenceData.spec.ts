import { describe, expect, it } from 'vitest'
import {
  buildConversationSummaries,
  MEDASK_DOCTORS_SEED_CONVERSATIONS,
} from '@/lib/medaskDoctorsReferenceData'
import type { DoctorsConversationDetail } from '@/types/medaskDoctors'

describe('reference creation authority', (): void => {
  it('preserves all four explicit seed instants', (): void => {
    expect(
      MEDASK_DOCTORS_SEED_CONVERSATIONS.map(
        (conversation: DoctorsConversationDetail): string | null => conversation.createdAt,
      ),
    ).toEqual([
      '2026-06-20T10:00:00.000Z',
      '2026-06-20T09:00:00.000Z',
      '2026-06-19T16:30:00.000Z',
      '2026-06-18T08:45:00.000Z',
    ])
  })
  it('copies raw creation and never falls back to activity', (): void => {
    const seed: DoctorsConversationDetail | undefined = MEDASK_DOCTORS_SEED_CONVERSATIONS[0]
    if (seed === undefined) throw new Error('Missing seed fixture')
    expect(buildConversationSummaries([{ ...seed, createdAt: null }])[0]?.createdAt).toBeNull()
    expect(buildConversationSummaries([{ ...seed, createdAt: 'raw-invalid' }])[0]?.createdAt).toBe(
      'raw-invalid',
    )
  })
})
