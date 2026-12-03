import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsStreamingIndicator from '@/components/medask-doctors/chat/DoctorsStreamingIndicator.vue'

describe('DoctorsStreamingIndicator', (): void => {
  it('renders the latest status while streaming', (): void => {
    const wrapper = mount(DoctorsStreamingIndicator, {
      props: {
        isStreaming: true,
        statusMessages: ['Searching guidelines', 'Drafting answer'],
      },
    })

    expect(wrapper.find('[data-testid="doctors-streaming-indicator"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Drafting answer')
  })

  it('falls back to a default label when there are no status messages', (): void => {
    const wrapper = mount(DoctorsStreamingIndicator, {
      props: {
        isStreaming: true,
        statusMessages: [],
      },
    })

    expect(wrapper.text()).toContain('Thinking')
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
