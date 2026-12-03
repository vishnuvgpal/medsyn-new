import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Router } from 'vue-router'

import DoctorLoginView from '@/views/medask-doctors/DoctorLoginView.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'

const GOOGLE_ACCOUNT_LOGIN_MESSAGE: string =
  'This account uses Google sign-in. Please sign in with Google.'

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })
}

describe('DoctorLoginView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('shows the Google account message when password login is unavailable', async () => {
    vi.spyOn(medaskDoctorsApiClient.auth, 'login').mockRejectedValue(
      new Error(GOOGLE_ACCOUNT_LOGIN_MESSAGE),
    )
    const wrapper = mount(DoctorLoginView, {
      global: { plugins: [buildRouter()], stubs: { DoctorsGoogleSignInButton: true } },
    })

    await wrapper.find('#doctor-login-email').setValue('dr.asha@example.com')
    await wrapper.find('#doctor-login-password').setValue('any-password')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('.doctors-entry-error').text()).toBe(GOOGLE_ACCOUNT_LOGIN_MESSAGE)
  })
})
