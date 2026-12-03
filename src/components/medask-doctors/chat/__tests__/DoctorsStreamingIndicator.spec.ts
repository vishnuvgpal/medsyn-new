import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsStreamingIndicator from '@/components/medask-doctors/chat/DoctorsStreamingIndicator.vue'

describe('DoctorsStreamingIndicator', (): void => {
  it('shows the latest status in friendly words while streaming', (): void => {
    const wrapper = mount(DoctorsStreamingIndicator, {
      props: {
        isStreaming: true,
        statusMessages: [
          'Analyzing query and planning search strategy...',
          'Synthesizing final answer...',
        ],
      },
    })

    expect(wrapper.find('[data-testid="doctors-streaming-indicator"]').exists()).toBe(true)
    expect(wrapper.text()).toBe('Writing your answer')
  })

  it.each([
    ['PubMed search started.', 'Starting the search'],
    ['Analyzing query and planning search strategy...', 'Understanding your question'],
    ['Planning next search (iteration 2/3, Gap-Filling phase)...', 'Planning the next search'],
    ['Searching for evidence (iteration 1/3, Discovery phase)...', 'Searching guidelines and literature'],
    ['Searching for evidence (iteration 2/3, Gap-Filling phase)...', 'Looking for missing evidence'],
    ['Searching for evidence (iteration 3/3, Verification phase)...', 'Double-checking the evidence'],
    ['Evaluating evidence coverage (iteration 1/3, Discovery phase)...', 'Checking what the evidence covers'],
    ['Synthesizing final answer...', 'Writing your answer'],
    ['Evaluating response compliance...', 'Reviewing the answer'],
    ['Amending response based on compliance feedback (round 1)...', 'Improving the answer'],
    ['Reading attached documents', 'Reading attached documents'],
  ])('turns the server message %s into %s', (serverMessage: string, words: string): void => {
    const wrapper = mount(DoctorsStreamingIndicator, {
      props: { isStreaming: true, statusMessages: [serverMessage] },
    })

    expect(wrapper.text()).toBe(words)
  })

  it('never shows a server message it does not know', (): void => {
    const wrapper = mount(DoctorsStreamingIndicator, {
      props: { isStreaming: true, statusMessages: ['Some new internal step (debug)'] },
    })

    expect(wrapper.text()).toBe('Working on your answer')
  })

  it('falls back to a default label when there are no status messages', (): void => {
    const wrapper = mount(DoctorsStreamingIndicator, {
      props: {
        isStreaming: true,
        statusMessages: [],
      },
    })

    expect(wrapper.text()).toBe('Working on your answer')
  })

  it('renders nothing when not streaming', (): void => {
    const wrapper = mount(DoctorsStreamingIndicator, {
      props: {
        isStreaming: false,
        statusMessages: [],
      },
    })

    expect(wrapper.find('[data-testid="doctors-streaming-indicator"]').exists()).toBe(false)
  })
})
