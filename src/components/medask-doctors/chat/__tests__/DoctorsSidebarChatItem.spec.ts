import type { DOMWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'

import rowSource from '@/components/medask-doctors/chat/DoctorsSidebarChatItem.vue?raw'
import DoctorsSidebarChatItem from '@/components/medask-doctors/chat/DoctorsSidebarChatItem.vue'
import type {
  DoctorsConversationSummary,
  DoctorsConversationHistoryDate,
} from '@/types/medaskDoctors'

const conversation: DoctorsConversationSummary = {
  id: 'conv-1',
  title: 'Antihypertensives in diabetes & CKD',
  last_message_preview:
    'ACE inhibitors or ARBs are preferred first-line agents.',
  createdAt: '2026-06-20T10:00:00.000Z',
  updated_at: '2026-06-20T10:00:00.000Z',
  is_patient_scoped: false,
  patient_id: null,
}

const historyDate: DoctorsConversationHistoryDate = {
  label: '1 day ago',
  dateTime: '2026-06-20T10:00:00.000Z',
  fullDateLabel: 'Created 20/06/2026 10:00:00 UTC',
}
enableAutoUnmount(afterEach)

describe('DoctorsSidebarChatItem', (): void => {
  it('a.2 A1 A4 shows Answering instead of the date and restores the date on settlement', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
      props: {
        conversation,
        active: false,
        historyDate,
        isAwaitingAnswer: true,
      },
    })
    expect(wrapper.find('[role="status"]').text()).toBe('Answering…')
    expect(wrapper.find('[role="status"] [aria-hidden="true"]').exists()).toBe(
      true,
    )
    expect(wrapper.find('time').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Date unavailable')
    await wrapper.setProps({ isAwaitingAnswer: false })
    expect(wrapper.find('time').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })
  it('a.2 A2 shows the date when the awaiting prop is absent', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
      props: { conversation, active: false, historyDate },
    })
    expect(wrapper.find('time').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })
  it('a.2 A3 shows Date unavailable when not awaiting and the date is unknown', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
      props: {
        conversation,
        active: false,
        historyDate: { ...historyDate, dateTime: null },
        isAwaitingAnswer: false,
      },
    })
    expect(wrapper.text()).toContain('Date unavailable')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })
  it('a.2 A5 A6 hides the indicator during rename and restores it on Escape', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
      props: {
        conversation,
        active: false,
        historyDate,
        isAwaitingAnswer: true,
      },
    })
    await wrapper.find('[aria-label="Chat options"]').trigger('click')
    await wrapper.find('.doctors-sidebar-chat-menu-item').trigger('click')
    expect(wrapper.find('input').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(wrapper.find('time').exists()).toBe(false)
    await wrapper.find('input').trigger('keydown.esc')
    expect(wrapper.find('[role="status"]').text()).toBe('Answering…')
    expect(wrapper.emitted('rename')).toBeUndefined()
  })
  it('a.2 A7 stops the pulse when reduced motion is requested', (): void => {
    expect(rowSource).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.doctors-sidebar-chat-status-dot[\s\S]*animation: none/,
    )
  })
  it.each([
    { ...historyDate, label: null },
    historyDate,
    { ...historyDate, label: '20/06' },
    { ...historyDate, label: '20/06/2026' },
    {
      label: 'Date unavailable',
      dateTime: null,
      fullDateLabel: 'Date unavailable',
    },
  ])(
    'renders supplied metadata $label without date math',
    (date: DoctorsConversationHistoryDate): void => {
      const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
        props: { conversation, active: true, historyDate: date },
      })
      expect(
        wrapper.find('.doctors-sidebar-chat-link').attributes('title'),
      ).toBe(date.fullDateLabel)
      expect(wrapper.find('.is-active').exists()).toBe(true)
      if (date.dateTime === null) {
        expect(wrapper.find('time').exists()).toBe(false)
        expect(wrapper.text()).toContain('Date unavailable')
        return
      }
      const time: DOMWrapper<HTMLTimeElement> = wrapper.find('time')
      expect(time.attributes('datetime')).toBe(date.dateTime)
      expect(time.attributes('aria-label')).toBe(date.fullDateLabel)
      expect(time.classes().includes('visually-hidden')).toBe(
        date.label === null,
      )
      expect(time.text()).toBe(date.label ?? date.fullDateLabel)
    },
  )

  it('selects on Enter and click but menu does not select, and delete emits', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
      props: { conversation, active: false, historyDate },
    })
    await wrapper.find('.doctors-sidebar-chat-link').trigger('keydown.enter')
    await wrapper.find('.doctors-sidebar-chat-link').trigger('click')
    await wrapper.find('[aria-label="Chat options"]').trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(2)
    await wrapper.find('.is-danger').trigger('click')
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  it('emits rename on Enter with the updated title', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
      props: {
        conversation,
        active: false,
        historyDate,
      },
    })

    await wrapper.find('[aria-label="Chat options"]').trigger('click')
    await wrapper.find('.doctors-sidebar-chat-menu-item').trigger('click')

    const input: DOMWrapper<HTMLInputElement> = wrapper.find('input')
    await input.setValue('Updated title')
    await input.trigger('keydown.enter')

    expect(wrapper.emitted('rename')?.[0]).toEqual(['Updated title'])
  })

  it('cancels rename on Escape without emitting rename', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebarChatItem, {
      props: {
        conversation,
        active: false,
        historyDate,
      },
    })

    await wrapper.find('[aria-label="Chat options"]').trigger('click')
    await wrapper.find('.doctors-sidebar-chat-menu-item').trigger('click')

    const input: DOMWrapper<HTMLInputElement> = wrapper.find('input')
    await input.setValue('Updated title')
    await input.trigger('keydown.esc')

    expect(wrapper.emitted('rename')).toBeUndefined()
    expect(wrapper.find('input').exists()).toBe(false)
  })
})
