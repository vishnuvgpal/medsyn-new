import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsFollowUpQuestions from '@/components/medask-doctors/chat/DoctorsFollowUpQuestions.vue'

const QUESTIONS: string[] = [
  'What is the recommended dose escalation schedule for semaglutide?',
  'What are the contraindications to GLP-1 agonists in thyroid disease?',
]

describe('DoctorsFollowUpQuestions', (): void => {
  it('renders one button per question', (): void => {
    const wrapper = mount(DoctorsFollowUpQuestions, { props: { questions: QUESTIONS } })

    const buttons = wrapper.findAll('[data-testid="doctors-follow-up"]')
    expect(buttons).toHaveLength(2)
    expect(buttons.map((button): string => button.text())).toEqual([
      expect.stringContaining(QUESTIONS[0] as string),
      expect.stringContaining(QUESTIONS[1] as string),
    ])
  })

  it('renders nothing when there are no questions', (): void => {
    const wrapper = mount(DoctorsFollowUpQuestions, { props: { questions: [] } })

    expect(wrapper.find('[data-testid="doctors-follow-ups"]').exists()).toBe(false)
  })

  it('emits the clicked question verbatim', async (): Promise<void> => {
    const wrapper = mount(DoctorsFollowUpQuestions, { props: { questions: QUESTIONS } })

    await wrapper.findAll('[data-testid="doctors-follow-up"]')[1]?.trigger('click')

    expect(wrapper.emitted('ask')).toEqual([[{ question: QUESTIONS[1] }]])
  })

  it('does not emit while disabled', async (): Promise<void> => {
    const wrapper = mount(DoctorsFollowUpQuestions, {
      props: { questions: QUESTIONS, disabled: true },
    })

    await wrapper.findAll('[data-testid="doctors-follow-up"]')[0]?.trigger('click')

    expect(wrapper.emitted('ask')).toBeUndefined()
  })

  it('marks the buttons disabled so they are not focusable mid-stream', (): void => {
    const wrapper = mount(DoctorsFollowUpQuestions, {
      props: { questions: QUESTIONS, disabled: true },
    })

    const button = wrapper.find('[data-testid="doctors-follow-up"]')
    expect(button.attributes('disabled')).toBeDefined()
  })
})
