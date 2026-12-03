import { afterEach, vi, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import {
  createChatApi,
  createChatTestStore,
  seedLoadedConversation,
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import DoctorsMessageList from '@/components/medask-doctors/chat/DoctorsMessageList.vue'
import type { DoctorsMessage } from '@/types/medaskDoctors'

describe('DoctorsMessageList', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals()
  })
  it('A40 disables follow-ups while the active conversation awaits an answer', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'A' })
    store.selectConversation({ conversationId: 'A' })
    stubChatStreamFetch({
      scriptedChatStreamsByConversationId: new Map([
        ['A', [createScriptedChatStream()]],
      ]),
    })
    void store.askQuestion({ conversationId: 'A', question: 'Q' })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: {
        messages: [
          {
            id: 'completed',
            role: 'assistant',
            status: 'completed',
            content:
              'Answer\n\n**What You Might Want to Ask Next**\n- Next question?',
          },
        ],
      },
    })
    expect(
      wrapper.get('[data-testid="doctors-follow-up"]').attributes('disabled'),
    ).toBeDefined()
    await wrapper.get('[data-testid="doctors-follow-up"]').trigger('click')
    expect(wrapper.emitted('ask')).toBeUndefined()
    wrapper.unmount()
    store.resetForSignOut()
  })
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  it('renders user and assistant message content', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'user',
        content: 'What is metformin used for?',
        status: 'completed',
      },
      {
        id: 'm2',
        role: 'assistant',
        content: 'It treats type 2 diabetes.',
        status: 'completed',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.text()).toContain('What is metformin used for?')
    expect(wrapper.text()).toContain('It treats type 2 diabetes.')
    expect(wrapper.findAll('.doctors-message-row')).toHaveLength(2)
  })

  it('shows an interrupted note on an interrupted assistant turn', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content: 'Partial...',
        status: 'interrupted',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.text()).toContain('interrupted')
  })

  it('renders assistant markdown as HTML (bold, lists)', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content:
          '**Metformin** is first-line.\n\n- Lifestyle change\n- Then metformin',
        status: 'completed',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })
    const html: string = wrapper.html()

    expect(html).toContain('<strong>Metformin</strong>')
    expect(html).toContain('<li>')
    expect(wrapper.findAll('.doctors-message-prose li')).toHaveLength(2)
  })

  it('does not render user content as markdown (plain text)', (): void => {
    const messages: DoctorsMessage[] = [
      { id: 'm1', role: 'user', content: '**not bold**', status: 'completed' },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.find('.doctors-message-prose').exists()).toBe(false)
    expect(wrapper.text()).toContain('**not bold**')
  })

  it('shows a failure note on a failed assistant turn', (): void => {
    const messages: DoctorsMessage[] = [
      { id: 'm1', role: 'assistant', content: 'Error: boom', status: 'failed' },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.text()).toContain('could not be completed')
  })

  it('renders a briefing Key Points blockquote as a highlight block', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content: '**Key Points**\n\n> - Start at 0.25 mg weekly [T-1]',
        status: 'completed',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.find('.doctors-message-prose blockquote').exists()).toBe(
      true,
    )
  })

  it('renders a markdown pipe table from a briefing answer', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content: '| Week | Dose |\n| --- | --- |\n| 1-4 | 0.25 mg |',
        status: 'completed',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.find('.doctors-message-prose table').exists()).toBe(true)
    expect(wrapper.findAll('.doctors-message-prose tbody tr')).toHaveLength(1)
  })

  it('renders follow-up questions as buttons and drops them from the prose', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content: [
          'Metformin is first-line [1].',
          '',
          '**What You Might Want to Ask Next**',
          '- Is metformin safe in CKD stage 4?',
          '- When should insulin be added?',
        ].join('\n'),
        status: 'completed',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.findAll('[data-testid="doctors-follow-up"]')).toHaveLength(2)
    expect(wrapper.find('.doctors-message-prose').text()).not.toContain(
      'What You Might Want to Ask Next',
    )
    expect(wrapper.find('.doctors-message-prose').text()).not.toContain(
      'Is metformin safe in CKD stage 4?',
    )
  })

  it('forwards a response copy payload unchanged', async (): Promise<void> => {
    const rawContent: '**Assistant** Markdown' = '**Assistant** Markdown'
    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: {
        messages: [
          {
            id: 'm1',
            role: 'assistant',
            content: rawContent,
            status: 'completed',
          },
        ],
      },
    })

    await wrapper.get('[aria-label="Copy response"]').trigger('click')

    expect(wrapper.emitted('copy')).toEqual([[{ text: rawContent }]])
  })

  it('emits ask with the clicked question so the view can auto-submit it', async (): Promise<void> => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content:
          'Body.\n\n**What You Might Want to Ask Next**\n- Is metformin safe in CKD stage 4?',
        status: 'completed',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })
    await wrapper.find('[data-testid="doctors-follow-up"]').trigger('click')

    expect(wrapper.emitted('ask')).toEqual([
      [{ question: 'Is metformin safe in CKD stage 4?' }],
    ])
  })

  it('suppresses follow-ups on a still-streaming turn', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content:
          'Body.\n\n**What You Might Want to Ask Next**\n- Is metformin safe in CKD stage 4?',
        status: 'streaming',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.find('[data-testid="doctors-follow-up"]').exists()).toBe(
      false,
    )
  })

  it('suppresses follow-ups on an interrupted turn', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content:
          'Body.\n\n**What You Might Want to Ask Next**\n- Is metformin safe in CKD stage 4?',
        status: 'interrupted',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.find('[data-testid="doctors-follow-up"]').exists()).toBe(
      false,
    )
  })

  it('never turns a user message into follow-up buttons', (): void => {
    const messages: DoctorsMessage[] = [
      {
        id: 'm1',
        role: 'user',
        content: '**What You Might Want to Ask Next**\n- Is this parsed?',
        status: 'completed',
      },
    ]

    const wrapper: ReturnType<typeof mount> = mount(DoctorsMessageList, {
      props: { messages },
    })

    expect(wrapper.find('[data-testid="doctors-follow-up"]').exists()).toBe(
      false,
    )
    expect(wrapper.text()).toContain('What You Might Want to Ask Next')
  })
})
