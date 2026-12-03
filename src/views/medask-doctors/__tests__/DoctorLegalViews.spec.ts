import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import type { Router } from 'vue-router'

import { PRIVACY_POLICY, TERMS_AND_CONDITIONS } from '@/lib/medaskDoctorsLegal'
import { createDoctorsRoutes } from '@/router/index'

import DoctorPrivacyView from '@/views/medask-doctors/DoctorPrivacyView.vue'
import DoctorTermsView from '@/views/medask-doctors/DoctorTermsView.vue'
import DoctorLoginView from '@/views/medask-doctors/DoctorLoginView.vue'
import DoctorRegisterView from '@/views/medask-doctors/DoctorRegisterView.vue'
import DoctorEntryView from '@/views/medask-doctors/DoctorEntryView.vue'

function buildRouter(): Router {
  return createRouter({ history: createMemoryHistory(), routes: createDoctorsRoutes() })
}

async function mountWithRouter(component: Component): Promise<VueWrapper> {
  const router: Router = buildRouter()
  await router.push('/terms-and-conditions')
  await router.isReady()
  return mount(component, { global: { plugins: [router] } })
}

describe('MedAsk doctors legal pages', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  it('renders every section of the terms and conditions', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountWithRouter(DoctorTermsView)

    expect(wrapper.get('h1').text()).toBe('MedSyn Terms of Use')
    expect(wrapper.findAll('h2')).toHaveLength(TERMS_AND_CONDITIONS.sections.length)
    expect(wrapper.text()).toContain(TERMS_AND_CONDITIONS.meta)
  })

  it('renders every section of the privacy policy', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountWithRouter(DoctorPrivacyView)

    expect(wrapper.get('h1').text()).toBe('MedSyn Privacy Policy')
    expect(wrapper.findAll('h2')).toHaveLength(PRIVACY_POLICY.sections.length)
  })

  it('renders the privacy policy tables, bold list leads and patient-information note', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountWithRouter(DoctorPrivacyView)

    expect(wrapper.findAll('table')).toHaveLength(5)
    expect(wrapper.findAll('th').map((th): string => th.text())).toContain('Legal basis under the GDPR')
    expect(wrapper.findAll('li strong').map((lead): string => lead.text())).toContain('Service providers')
    expect(wrapper.get('.doctors-legal-note').text()).toContain('MedSyn is not designed to process patient information.')
  })

  it('renders the terms numbered clauses as subheadings', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountWithRouter(DoctorTermsView)

    const clauses: string[] = wrapper.findAll('h3').map((heading): string => heading.text())
    expect(clauses).toContain('1.1 Who can hold an account')
    expect(clauses).toContain('10.5 Your indemnity')
    expect(wrapper.find('.doctors-legal-note').exists()).toBe(false)
  })

  it('shows the version and last-updated date on both pages', (): void => {
    expect(TERMS_AND_CONDITIONS.meta).toBe('Version 1.0 · Last updated: October 30, 2026')
    expect(PRIVACY_POLICY.meta).toBe('Version 1.0 · Last updated: October 30, 2026')
  })

  it('offers a link back to the app from a legal page', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountWithRouter(DoctorTermsView)

    const backLink = wrapper.findAll('a').find((link): boolean => link.text() === 'Back to MedAsk')
    expect(backLink?.attributes('href')).toBe('/')
  })
})

describe('MedAsk doctors auth pages legal links', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  it.each([
    ['login', DoctorLoginView],
    ['register', DoctorRegisterView],
    ['entry', DoctorEntryView],
  ])('points the %s page legal copy at the static pages in a new tab', async (_name: string, view: Component): Promise<void> => {
    const wrapper: VueWrapper = await mountWithRouter(view)
    const legalLinks = wrapper.get('.doctors-entry-legal').findAll('a')

    expect(legalLinks.map((link): string | undefined => link.attributes('href'))).toEqual([
      '/terms-and-conditions',
      '/privacy-policy',
    ])
    for (const link of legalLinks) {
      expect(link.attributes('target')).toBe('_blank')
    }
  })
})
