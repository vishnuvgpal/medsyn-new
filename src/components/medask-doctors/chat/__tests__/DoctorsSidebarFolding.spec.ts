import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import sidebarSource from '@/components/medask-doctors/chat/DoctorsSidebar.vue?raw'
import shellSource from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue?raw'

beforeEach((): void => {
  localStorage.clear()
  setActivePinia(createPinia())
})

afterEach((): void => {
  localStorage.clear()
})

describe('menu folding', (): void => {
  it('starts open, and remembers a folded section and a collapsed menu on this browser', (): void => {
    const ui = useMedaskDoctorsUiStore()
    expect(ui.isSidebarCollapsed).toBe(false)
    expect(ui.isPatientsSectionCollapsed).toBe(false)
    expect(ui.isEvidenceSectionCollapsed).toBe(false)

    ui.toggleMenuSection('patients')
    ui.toggleSidebarCollapsed()
    expect(localStorage.getItem('medask_doctors_menu_patients_collapsed')).toBe('true')
    expect(localStorage.getItem('medask_doctors_sidebar_collapsed')).toBe('true')

    setActivePinia(createPinia())
    const reloaded = useMedaskDoctorsUiStore()
    expect(reloaded.isPatientsSectionCollapsed).toBe(true)
    expect(reloaded.isEvidenceSectionCollapsed).toBe(false)
    expect(reloaded.isSidebarCollapsed).toBe(true)
  })

  it('folds only the lists: search and the "new" rows sit outside them', (): void => {
    // The patient rows and the chat list are the only parts tied to the fold.
    expect(sidebarSource).toContain("v-for=\"(patient, index) in uiStore.isPatientsSectionCollapsed ? [] : recentPatients\"")
    expect(sidebarSource).toMatch(/v-if="uiStore.isEvidenceSectionCollapsed" class="doctors-sidebar-list-folded"/)
    expect(sidebarSource.match(/isPatientsSectionCollapsed|isEvidenceSectionCollapsed/g)?.length).toBe(4)
  })

  it('narrows the page column and drops the resize handle while collapsed', (): void => {
    expect(shellSource).toContain('isSidebarCollapsed.value ? COLLAPSED_SIDEBAR_WIDTH : sidebarWidth.value')
    expect(shellSource).toContain('v-if="!isSidebarCollapsed"')
  })
})
