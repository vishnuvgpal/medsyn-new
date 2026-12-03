import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Router } from 'vue-router'

import DoctorForgotPasswordView from '@/views/medask-doctors/DoctorForgotPasswordView.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'

const GOOGLE_ACCOUNT_PASSWORD_RESET_MESSAGE: string =
  'This account uses Google sign-in. Please sign in with Google. If you have forgotten your Google password, reset it with Google.'

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })
}

describe('DoctorForgotPasswordView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('shows "Check your email" after a successful request', async () => {
    vi.spyOn(medaskDoctorsApiClient.auth, 'requestPasswordReset').mockResolvedValue({
      message: 'If an account exists for that email, a password reset link has been sent.',
    })
    const wrapper = mount(DoctorForgotPasswordView, { global: { plugins: [buildRouter()] } })

    await wrapper.find('#doctor-forgot-email').setValue('dr.asha@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Check your email')
    expect(wrapper.find('.doctors-forgot-error').exists()).toBe(false)
  })

  it('shows the Google account message and stays on the form', async () => {
    vi.spyOn(medaskDoctorsApiClient.auth, 'requestPasswordReset').mockRejectedValue(
      new Error(GOOGLE_ACCOUNT_PASSWORD_RESET_MESSAGE),
    )
    const wrapper = mount(DoctorForgotPasswordView, { global: { plugins: [buildRouter()] } })

    await wrapper.find('#doctor-forgot-email').setValue('dr.asha@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe(GOOGLE_ACCOUNT_PASSWORD_RESET_MESSAGE)
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Check your email')
  })

  it('does not call the API when the email is empty', async () => {
    const requestSpy = vi.spyOn(medaskDoctorsApiClient.auth, 'requestPasswordReset')
    const wrapper = mount(DoctorForgotPasswordView, { global: { plugins: [buildRouter()] } })

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(requestSpy).not.toHaveBeenCalled()
  })
})
