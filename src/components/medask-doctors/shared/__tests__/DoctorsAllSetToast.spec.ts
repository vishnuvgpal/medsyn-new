import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import DoctorsToastHost from '@/components/medask-doctors/shared/DoctorsToastHost.vue'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

describe('first-time "all set" toast', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
    sessionStorage.clear()
    vi.useFakeTimers()
  })

  afterEach((): void => {
    vi.useRealTimers()
  })

  it('is reported once after a doctor finished setting up', (): void => {
    const authStore = useMedaskDoctorsAuthStore()
    sessionStorage.setItem('medask_doctors_newly_set_up', 'true')

    expect(authStore.takeNewlySetUp()).toBe(true)
    expect(authStore.takeNewlySetUp()).toBe(false)
  })

  it('shows a title, a quieter line and a close button, and leaves by itself', async (): Promise<void> => {
    const uiStore = useMedaskDoctorsUiStore()
    const wrapper = mount(DoctorsToastHost)

    uiStore.showToast({
      title: "You're all set, Dr. Priya Sharma",
      message: 'Your MedSyn account is ready. Ask your first clinical question to get started.',
      isDismissible: true,
      durationMs: 6000,
    })
    await nextTick()

    expect(wrapper.find('.doctors-toast-title').text()).toBe("You're all set, Dr. Priya Sharma")
    expect(wrapper.find('.doctors-toast-message.is-secondary').text()).toContain('Ask your first clinical question')
    expect(wrapper.find('.doctors-toast-close').exists()).toBe(true)

    vi.advanceTimersByTime(5900)
    await nextTick()
    expect(wrapper.findAll('.doctors-toast-item')).toHaveLength(1)

    vi.advanceTimersByTime(200)
    await nextTick()
    expect(wrapper.findAll('.doctors-toast-item')).toHaveLength(0)
  })

  it('closes with the close button', async (): Promise<void> => {
    const uiStore = useMedaskDoctorsUiStore()
    const wrapper = mount(DoctorsToastHost)
    uiStore.showToast({ title: 'All set', message: 'Ready.', isDismissible: true, durationMs: 6000 })
    await nextTick()

    await wrapper.find('.doctors-toast-close').trigger('click')
    expect(wrapper.findAll('.doctors-toast-item')).toHaveLength(0)
  })
})
