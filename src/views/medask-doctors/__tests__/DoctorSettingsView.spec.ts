import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import DoctorSettingsView from '@/views/medask-doctors/DoctorSettingsView.vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import type { DoctorAccessGrant, DoctorBootstrapResponse } from '@/types/medaskDoctors'

function bootstrapFixture(): DoctorBootstrapResponse {
  return {
    doctor: {
      id: 'doctor-1',
      email: 'priya@example.com',
      full_name: 'Dr. Priya Sharma',
      first_name: 'Priya',
      country_code: 'IN',
      primary_specialty_code: 'Cardiology',
      phone_number: '+919876543210',
      years_in_practice_bucket: '2-5',
      practice_setting: 'Private hospital',
      medical_registration_number: 'MH-2019-00456',
      profile_completed: true,
      access_granted: true,
    },
    access_grant: {
      id: 'grant-1',
      grant_type: 'sponsored',
      sponsor_name: 'Sun Pharma',
      status: 'active',
      valid_until: '2027-06-20',
    },
    sidebar_summary: {
      doctor_name: 'Dr. Priya Sharma',
      specialty_label: 'Cardiology',
      location_label: 'India',
      initials: 'PS',
    },
    usage: { used_percentage: 10, resets_at_label: 'Resets at 12:00 AM' },
    starter_prompts: [],
    next_route: '/welcome',
  }
}

function mountView() {
  return mount(DoctorSettingsView, {
    global: {
      stubs: {
        DoctorsSidebarShell: { template: '<div><slot /></div>' },
        DoctorsMobileTopBar: true,
        DoctorsIcon: true,
      },
    },
  })
}

describe('DoctorSettingsView', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
    const store = useMedaskDoctorsAuthStore()
    const fixture = bootstrapFixture()
    store.doctor = fixture.doctor
    store.accessGrant = fixture.access_grant
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('shows all three settings sections and keeps email read-only', (): void => {
    const wrapper = mountView()

    expect(wrapper.text()).toContain('Profile')
    expect(wrapper.text()).toContain('Specialty & practice')
    expect(wrapper.text()).toContain('Subscription')
    expect(wrapper.find('#settings-email').attributes('disabled')).toBeDefined()
    expect(wrapper.find('#settings-registration').attributes('required')).toBeUndefined()
    expect(wrapper.text()).toContain('Optional. This is visible to support when they review your account.')
    expect(wrapper.text()).toContain('Your email is your sign-in identity. Contact support if it needs to change.')
    expect(wrapper.text()).not.toContain('tailor answers')
  })

  it('shows only status and expiry in the subscription section', (): void => {
    const wrapper = mountView()
    const labels: string[] = wrapper.findAll('#subscription dt').map((dt) => dt.text())

    expect(labels).toEqual(['Status', 'Expiry'])
  })

  it('labels sponsored grants as sponsored access', (): void => {
    const wrapper = mountView()

    expect(wrapper.find('.doctors-access-card-title strong').text()).toBe('Sponsored access')
  })

  it('labels code redemption grants as access code', (): void => {
    const store = useMedaskDoctorsAuthStore()
    store.accessGrant = { ...bootstrapFixture().access_grant!, grant_type: 'code_redemption' }
    const wrapper = mountView()

    expect(wrapper.find('.doctors-access-card-title strong').text()).toBe('Access code')
  })

  it('shows not available when the grant type is unknown', (): void => {
    const store = useMedaskDoctorsAuthStore()
    store.accessGrant = {
      ...bootstrapFixture().access_grant!,
      grant_type: 'legacy' as unknown as DoctorAccessGrant['grant_type'],
    }
    const wrapper = mountView()

    expect(wrapper.find('.doctors-access-card-title strong').text()).toBe('Not available')
  })

  it('hydrates existing user data when bootstrap finishes after a direct page load', async (): Promise<void> => {
    const store = useMedaskDoctorsAuthStore()
    store.doctor = null
    store.accessGrant = null
    const wrapper = mountView()

    expect((wrapper.find('#settings-full-name').element as HTMLInputElement).value).toBe('')

    const fixture = bootstrapFixture()
    store.doctor = fixture.doctor
    store.accessGrant = fixture.access_grant
    await flushPromises()

    expect((wrapper.find('#settings-full-name').element as HTMLInputElement).value).toBe('Dr. Priya Sharma')
    expect((wrapper.find('#settings-email').element as HTMLInputElement).value).toBe('priya@example.com')
    expect((wrapper.find('#settings-phone').element as HTMLInputElement).value).toBe('+919876543210')
    expect((wrapper.find('#settings-registration').element as HTMLInputElement).value).toBe('MH-2019-00456')
    expect((wrapper.find('#settings-specialty').element as HTMLSelectElement).value).toBe('Cardiology')
    expect((wrapper.find('#settings-country').element as HTMLSelectElement).value).toBe('IN')
    expect((wrapper.find('#settings-years').element as HTMLSelectElement).value).toBe('2-5')
    expect((wrapper.find('#settings-practice').element as HTMLSelectElement).value).toBe('Private hospital')
  })

  it('saves every editable field through the profile endpoint', async (): Promise<void> => {
    const updateSpy = vi.spyOn(medaskDoctorsApiClient.profile, 'update').mockResolvedValue({
      id: 'doctor-1',
      email: 'priya@example.com',
      full_name: 'Dr. Priya Nair',
      primary_specialty_code: 'Neurology',
      country_code: 'GB',
      phone_number: '+442012345678',
      years_in_practice_bucket: '10+',
      practice_setting: 'Private clinic',
      medical_registration_number: 'UK-1234',
      status: 'active',
    })
    vi.spyOn(medaskDoctorsApiClient.onboarding, 'bootstrap').mockResolvedValue(bootstrapFixture())
    const wrapper = mountView()

    await wrapper.find('#settings-full-name').setValue('  Dr. Priya Nair  ')
    await wrapper.find('#settings-phone').setValue('  +442012345678  ')
    await wrapper.find('#settings-registration').setValue('  UK-1234  ')
    await wrapper.find('#settings-specialty').setValue('Neurology')
    await wrapper.find('#settings-country').setValue('GB')
    await wrapper.find('#settings-years').setValue('10+')
    await wrapper.find('#settings-practice').setValue('Private clinic')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(updateSpy).toHaveBeenCalledWith({
      full_name: 'Dr. Priya Nair',
      primary_specialty_code: 'Neurology',
      country_code: 'GB',
      phone_number: '+442012345678',
      years_in_practice_bucket: '10+',
      practice_setting: 'Private clinic',
      medical_registration_number: 'UK-1234',
    })
  })
})
