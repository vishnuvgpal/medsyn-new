import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { medaskDoctorsClient } from '@/api/medaskDoctorsClient'
import { MEDASK_DOCTORS_STARTER_PROMPTS } from '@/lib/medaskDoctorsReferenceData'
import type { DoctorsConversationDetail } from '@/types/medaskDoctors'

describe('mock conversation creation authority', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-28T10:00:00Z'))
  })
  afterEach((): void => {
    localStorage.clear()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  it.each(['question', 'prompt'])(
    'retains original creation after %s creation, continuation and rename',
    async (gesture: string): Promise<void> => {
      const promptId: string = MEDASK_DOCTORS_STARTER_PROMPTS[0]?.id ?? ''
      const created: DoctorsConversationDetail =
        gesture === 'question'
          ? await medaskDoctorsClient.createConversationFromQuestion({
              question: 'Synthetic question',
            })
          : await medaskDoctorsClient.createConversationFromPrompt({
              promptId,
            })
      expect(created.createdAt).toBe('2026-06-28T10:00:00.000Z')
      vi.setSystemTime(new Date('2026-07-01T12:00:00Z'))
      const continued: DoctorsConversationDetail = await medaskDoctorsClient.continueConversation({
        conversationId: created.id,
        question: 'Another question',
      })
      const renamed: DoctorsConversationDetail = await medaskDoctorsClient.renameConversation({
        conversationId: created.id,
        title: 'Renamed',
      })
      expect(continued.createdAt).toBe(created.createdAt)
      expect(renamed.createdAt).toBe(created.createdAt)
      expect(renamed.updated_at).toBe('2026-07-01T12:00:00.000Z')
      expect(
        (await medaskDoctorsClient.listConversations()).find(
          (conversation): boolean => conversation.id === created.id,
        )?.createdAt,
      ).toBe(created.createdAt)
    },
  )
  it('keeps a missing legacy creation field unknown despite valid activity', async (): Promise<void> => {
    const created: DoctorsConversationDetail =
      await medaskDoctorsClient.createConversationFromQuestion({
        question: 'Legacy',
      })
    const { createdAt: omittedCreation, ...legacy } = created
    expect(omittedCreation).toBeDefined()
    localStorage.setItem('medask_doctors_app_conversations', JSON.stringify([legacy]))
    expect((await medaskDoctorsClient.listConversations())[0]?.createdAt).toBeNull()
  })
})
