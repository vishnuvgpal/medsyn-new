import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'
import DoctorsSplitHeroLayout from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue'
import centeredSource from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue?raw'
import splitSource from '@/components/medask-doctors/layout/DoctorsSplitHeroLayout.vue?raw'
import sidebarSource from '@/components/medask-doctors/chat/DoctorsSidebar.vue?raw'
import entryViewSource from '@/views/medask-doctors/DoctorEntryView.vue?raw'
import loginViewSource from '@/views/medask-doctors/DoctorLoginView.vue?raw'
import registerViewSource from '@/views/medask-doctors/DoctorRegisterView.vue?raw'

// Vitest stubs stylesheet imports, so read the global SCSS from disk.
const mainStyles: string = readFileSync(resolve(__dirname, '../../../../assets/css/main.scss'), 'utf8')

function mountSplitLayout(): VueWrapper {
  return mount(DoctorsSplitHeroLayout, {
    props: { brandHeadline: 'Headline', brandSub: 'Sub' },
  })
}

describe('DoctorsSplitHeroLayout MedSyn branding', (): void => {
  it('renders the MedSyn logo in the form column', (): void => {
    const logo = mountSplitLayout().get('.doctors-split-logo .doctors-logo-image.is-light')

    expect(logo.attributes('alt')).toBe('MedSyn')
    expect(logo.attributes('src')).toContain('medsyn-logo-light')
  })

  it('sizes the form-column logo at 28px tall', (): void => {
    const logo = mountSplitLayout().get('.doctors-split-logo .doctors-logo-image.is-light')

    expect(logo.attributes('style')).toContain('height: 28px')
  })

  it('shows the reversed logo on the photo panel, with no badge by default', (): void => {
    const tops = mountSplitLayout().findAll('.doctors-split-brand-top')

    expect(tops).toHaveLength(2)
    tops.forEach((top) => {
      expect(top.find('.doctors-logo.is-on-dark').exists()).toBe(true)
      expect(top.text()).toBe('')
    })
  })

  it('no longer references the old MedAsk logo', (): void => {
    expect(splitSource).not.toContain('medask-logo')
  })
})

describe('Doctor hero overlay', (): void => {
  it('darkens the photo with the Blue 950 token, top to bottom', (): void => {
    expect(mainStyles).toMatch(
      /\.doctors-brand-photo-overlay::before \{[^}]*linear-gradient\(\s*180deg,[^}]*var\(--blue-950\) 100%\s*\)/s,
    )
  })
})

describe('Doctor auth views badge text', (): void => {
  it.each([
    ['login', loginViewSource],
    ['register', registerViewSource],
  ])('the %s view no longer passes a beta badge', (_name: string, source: string): void => {
    expect(source).not.toContain('brand-top=')
    expect(source).not.toContain('MedAsk · Beta')
  })

  it('the unused entry view is left as it was', (): void => {
    expect(entryViewSource).toContain('brand-top="MedSyn · Beta v2.0"')
  })
})

describe('DoctorsCenteredFlowLayout MedSyn branding', (): void => {
  it('renders the MedSyn logo in the header', (): void => {
    const wrapper: VueWrapper = mount(DoctorsCenteredFlowLayout)
    const logo = wrapper.get('.doctors-centered-header .doctors-centered-logo .doctors-logo-image.is-light')

    expect(logo.attributes('alt')).toBe('MedSyn')
    expect(logo.attributes('src')).toContain('medsyn-logo-light')
  })

  it('sizes the logo at 32px tall', (): void => {
    const wrapper: VueWrapper = mount(DoctorsCenteredFlowLayout)
    const logo = wrapper.get('.doctors-centered-logo .doctors-logo-image.is-light')

    expect(logo.attributes('style')).toContain('height: 32px')
    expect(centeredSource).not.toContain('medask-logo')
  })
})

describe('DoctorsSidebar MedSyn logo size', (): void => {
  it('uses the dark logo at 32px with no background behind it', (): void => {
    expect(sidebarSource).toContain("@/assets/medask-doctors/medsyn-logo-dark.svg")
    expect(sidebarSource).toMatch(/\.doctors-sidebar-logo-card \{[^}]*img \{[^}]*height: 2rem;[^}]*width: auto;/s)
    expect(sidebarSource).not.toMatch(/\.doctors-sidebar-logo-card \{[^{}]*background/s)
  })
})
