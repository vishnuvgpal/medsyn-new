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
  it('renders the light MedSyn logo in the form column', (): void => {
    const logo = mountSplitLayout().get('.doctors-split-logo')

    expect(logo.attributes('alt')).toBe('MedSyn')
    expect(logo.attributes('src')).toContain('medsyn-logo-light')
  })

  it('sizes the logo at 36px tall with auto width', (): void => {
    expect(splitSource).toMatch(/\.doctors-split-logo \{[^}]*width: auto;[^}]*height: 2\.25rem;/s)
  })

  it('defaults the hero badge to MedSyn · Beta v2.0', (): void => {
    const badges = mountSplitLayout().findAll('.doctors-split-brand-top')

    expect(badges).toHaveLength(2)
    badges.forEach((badge) => expect(badge.text()).toBe('MedSyn · Beta v2.0'))
  })

  it('gives the hero badge the semi-transparent pill used on admin login', (): void => {
    expect(splitSource).toMatch(
      /\.doctors-split-brand-top \{[^}]*border-radius: 999px;[^}]*background-color: rgba\(255, 255, 255, 0\.15\);[^}]*backdrop-filter: blur\(4px\);/s,
    )
  })

  it('no longer references the old MedAsk logo', (): void => {
    expect(splitSource).not.toContain('medask-logo')
  })
})

describe('Doctor hero overlay', (): void => {
  it('matches the admin login navy overlay', (): void => {
    expect(mainStyles).toMatch(
      /\.doctors-brand-photo-overlay::before \{[^}]*linear-gradient\(\s*135deg,\s*rgba\(15, 42, 71, 0\.78\) 0%,\s*rgba\(8, 57, 68, 0\.72\) 60%,\s*rgba\(6, 58, 76, 0\.78\) 100%\s*\)/s,
    )
  })
})

describe('Doctor auth views badge text', (): void => {
  it.each([
    ['entry', entryViewSource],
    ['login', loginViewSource],
    ['register', registerViewSource],
  ])('the %s view passes the MedSyn badge text', (_name: string, source: string): void => {
    expect(source).toContain('brand-top="MedSyn · Beta v2.0"')
    expect(source).not.toContain('MedAsk · Beta')
  })
})

describe('DoctorsCenteredFlowLayout MedSyn branding', (): void => {
  it('renders the light MedSyn logo in the white header', (): void => {
    const wrapper: VueWrapper = mount(DoctorsCenteredFlowLayout)
    const logo = wrapper.get('.doctors-centered-header .doctors-centered-logo')

    expect(logo.attributes('alt')).toBe('MedSyn')
    expect(logo.attributes('src')).toContain('medsyn-logo-light')
  })

  it('sizes the logo at 32px tall with auto width', (): void => {
    expect(centeredSource).toMatch(/\.doctors-centered-logo \{[^}]*height: 2rem;[^}]*width: auto;/s)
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
