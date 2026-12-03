import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const google = vi.hoisted(() => ({
  isAvailable: true,
  renderButton: vi.fn(),
}))

vi.mock('@/composables/useGoogleIdentity', () => ({
  useGoogleIdentity: () => ({
    isAvailable: google.isAvailable,
    renderButton: google.renderButton,
  }),
}))

import DoctorsGoogleSignInButton from '@/components/medask-doctors/shared/DoctorsGoogleSignInButton.vue'

describe('DoctorsGoogleSignInButton', (): void => {
  it('renders nothing when Google sign-in is not configured', (): void => {
    google.isAvailable = false
    google.renderButton.mockReset()

    const wrapper = mount(DoctorsGoogleSignInButton)

    expect(wrapper.find('[data-testid="google-sign-in-button"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('or with email')
    expect(google.renderButton).not.toHaveBeenCalled()
  })

  it('renders the Google button and emits the credential', async (): Promise<void> => {
    google.isAvailable = true
    google.renderButton.mockReset()
    google.renderButton.mockImplementation(
      async (params: { onCredential: (credential: string) => void }): Promise<void> => {
        params.onCredential('google-id-token')
      },
    )

    const wrapper = mount(DoctorsGoogleSignInButton)
    await flushPromises()

    expect(wrapper.find('[data-testid="google-sign-in-button"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('or with email')
    expect(wrapper.emitted('credential')).toEqual([['google-id-token']])
  })

  it('emits an error message when Google fails to load', async (): Promise<void> => {
    google.isAvailable = true
    google.renderButton.mockReset()
    google.renderButton.mockRejectedValue(new Error('Google sign-in could not be loaded.'))

    const wrapper = mount(DoctorsGoogleSignInButton)
    await flushPromises()

    expect(wrapper.emitted('error')).toEqual([['Google sign-in could not be loaded.']])
  })
})
