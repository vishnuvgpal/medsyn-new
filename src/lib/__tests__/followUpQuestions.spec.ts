import { describe, expect, it } from 'vitest'

import {
  MAX_FOLLOW_UP_QUESTIONS,
  splitFollowUpQuestions,
} from '@/lib/followUpQuestions'
import type { DoctorsAnswerSections } from '@/lib/followUpQuestions'

const BRIEFING_ANSWER: string = [
  '**Key Points**',
  '',
  '> - Start at 0.25 mg once weekly for 4 weeks [T-1]',
  '> - Escalate to 0.5 mg weekly at week 5 [T-1]',
  '',
  '**Details**',
  '',
  '| Week | Dose |',
  '| --- | --- |',
  '| 1-4 | 0.25 mg |',
  '',
  '**References**',
  '',
  '*Peer-Reviewed*',
  '- [1] SUSTAIN-6, NEJM, 2016',
  '',
  '**What You Might Want to Ask Next**',
  '',
  '- What is the recommended dose escalation schedule for semaglutide?',
  '- What are the contraindications to GLP-1 agonists in thyroid disease?',
].join('\n')

describe('splitFollowUpQuestions', (): void => {
  it('extracts the questions from a briefing-format answer', (): void => {
    const sections: DoctorsAnswerSections = splitFollowUpQuestions({
      content: BRIEFING_ANSWER,
    })

    expect(sections.followUpQuestions).toEqual([
      'What is the recommended dose escalation schedule for semaglutide?',
      'What are the contraindications to GLP-1 agonists in thyroid disease?',
    ])
  })

  it('removes the follow-up block from the body so it is not rendered twice', (): void => {
    const sections: DoctorsAnswerSections = splitFollowUpQuestions({
      content: BRIEFING_ANSWER,
    })

    expect(sections.body).not.toContain('What You Might Want to Ask Next')
    expect(sections.body).not.toContain('dose escalation schedule for semaglutide')
    expect(sections.body).toContain('**Key Points**')
    expect(sections.body).toContain('*Peer-Reviewed*')
  })

  it('returns the content unchanged when there is no follow-up heading', (): void => {
    const content: string = '**Answer**\n\nMetformin is first-line therapy [1].'

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.body).toBe(content)
    expect(sections.followUpQuestions).toEqual([])
  })

  it('handles an empty message without throwing', (): void => {
    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content: '' })

    expect(sections.body).toBe('')
    expect(sections.followUpQuestions).toEqual([])
  })

  it('accepts a markdown heading', (): void => {
    const result = splitFollowUpQuestions({
      content: 'Answer text.\n\n## What You Might Want to Ask Next\n\n- First question?\n- Second question?',
    })
    expect(result.body).toBe('Answer text.')
    expect(result.followUpQuestions).toEqual(['First question?', 'Second question?'])
  })

  it('accepts an unbolded heading', (): void => {
    const content: string = 'Body text.\n\nWhat You Might Want to Ask Next\n\n- Is metformin safe in CKD stage 4?'

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.followUpQuestions).toEqual(['Is metformin safe in CKD stage 4?'])
  })

  it('accepts numbered list items', (): void => {
    const content: string = [
      'Body text.',
      '',
      '**What You Might Want to Ask Next**',
      '1. What is the HbA1c target in elderly patients?',
      '2. When should insulin be added?',
    ].join('\n')

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.followUpQuestions).toEqual([
      'What is the HbA1c target in elderly patients?',
      'When should insulin be added?',
    ])
  })

  it('strips emphasis so the question is submitted as plain text', (): void => {
    const content: string = [
      'Body text.',
      '',
      '**What You Might Want to Ask Next**',
      '- **What is the `metformin` dose in _renal_ impairment?**',
    ].join('\n')

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.followUpQuestions).toEqual([
      'What is the metformin dose in renal impairment?',
    ])
  })

  it('stops at the next bold section heading', (): void => {
    const content: string = [
      'Body text.',
      '',
      '**What You Might Want to Ask Next**',
      '- Is metformin safe in CKD stage 4?',
      '',
      '**Disclaimer**',
      '- This is not medical advice.',
    ].join('\n')

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.followUpQuestions).toEqual(['Is metformin safe in CKD stage 4?'])
  })

  it('stops at a trailing prose line that is not a list item', (): void => {
    const content: string = [
      'Body text.',
      '',
      '**What You Might Want to Ask Next**',
      '- Is metformin safe in CKD stage 4?',
      'Let me know if you want more detail.',
    ].join('\n')

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.followUpQuestions).toEqual(['Is metformin safe in CKD stage 4?'])
  })

  it('caps a runaway generation at MAX_FOLLOW_UP_QUESTIONS', (): void => {
    const items: string[] = Array.from(
      { length: MAX_FOLLOW_UP_QUESTIONS + 4 },
      (_unused: unknown, index: number): string => `- Question number ${index}?`,
    )
    const content: string = ['Body.', '', '**What You Might Want to Ask Next**', ...items].join('\n')

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.followUpQuestions).toHaveLength(MAX_FOLLOW_UP_QUESTIONS)
  })

  it('leaves a mid-stream answer intact when the heading has no items yet', (): void => {
    const content: string = 'Body text.\n\n**What You Might Want to Ask Next**\n'

    const sections: DoctorsAnswerSections = splitFollowUpQuestions({ content })

    expect(sections.body).toBe(content)
    expect(sections.followUpQuestions).toEqual([])
  })
})
