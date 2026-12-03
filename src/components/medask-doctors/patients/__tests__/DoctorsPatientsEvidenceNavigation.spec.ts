import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Router } from 'vue-router'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import DoctorsSidebar from '@/components/medask-doctors/chat/DoctorsSidebar.vue'
import DoctorsPatientSheet from '@/components/medask-doctors/patients/DoctorsPatientSheet.vue'
import DoctorsSearchModal from '@/components/medask-doctors/shared/DoctorsSearchModal.vue'
import { createChatApi, createChatTestStore } from '@/lib/__tests__/chatStreamTestDoubles'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsTranscribeStore } from '@/stores/medaskDoctorsTranscribe'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsPatient } from '@/types/medaskDoctorsPatients'

// These tests are about the app with the patient layer switched on.
vi.mock('@/lib/medaskDoctorsFlags', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/medaskDoctorsFlags')>()
  return {
    ...original,
    MEDASK_DOCTORS_FLAGS: { ...original.MEDASK_DOCTORS_FLAGS, patientManagement: true },
  }
})

function patientFixture(index: number, overrides: Partial<DoctorsPatient> = {}): DoctorsPatient {
  return {
    id: `patient-${index}`,
    initials: `P${index}`,
    avatarTone: 'navy',
    name: `Patient ${index}`,
    age: 50 + index,
    sex: 'M',
    mrn: `${index}`,
    addedLabel: 'Added today',
    primaryConditions: index === 1 ? ['Type 2 Diabetes'] : ['Asthma'],
    secondaryConditions: [],
    importantNotes: '',
    reports: [],
    visits: [],
    chats: [
      { id: `pchat-${index}-a`, title: `HbA1c trend ${index}`, preview: '', timeLabel: '2 hours ago' },
      { id: `pchat-${index}-b`, title: `Blood pressure ${index}`, preview: '', timeLabel: 'Yesterday' },
    ],
    lastSeenLabel: 'Seen today',
    oneLineSummary: `${50 + index}M · summary ${index}`,
    ...overrides,
  }
}

const PATIENTS: DoctorsPatient[] = [1, 2, 3, 4, 5, 6, 7].map((index: number): DoctorsPatient => patientFixture(index))
const wrappers: VueWrapper[] = []
let router: Router
let chatApi: MedaskDoctorsChatApi

function conversation(id: string, title: string): { id: string; doctor_id: string; lattice_conversation_id: null; title: string; created_at: string; updated_at: string } {
  const now: string = new Date().toISOString()
  return { id, doctor_id: 'doctor-1', lattice_conversation_id: null, title, created_at: now, updated_at: now }
}

beforeEach(async (): Promise<void> => {
  chatApi = createChatApi()
  chatApi.conversations.list = vi.fn(chatApi.conversations.list).mockResolvedValue([
    conversation('evidence-1', 'Statins in CKD'),
    // The server lists every conversation. This one belongs to Patient 1.
    conversation('pchat-1-a', 'HbA1c trend 1'),
  ])
  createChatTestStore({ api: chatApi })
  vi.spyOn(medaskDoctorsApiClient.patients, 'list').mockResolvedValue(PATIENTS)
  vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockImplementation(
    async (id: string): Promise<DoctorsPatient> => PATIENTS.find((patient: DoctorsPatient): boolean => patient.id === id) ?? patientFixture(99),
  )
  const auth = useMedaskDoctorsAuthStore()
  auth.isHydrated = true
  auth.session = { doctor: { id: 'doctor-1' } } as never
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/chat/:conversation_id?', component: { template: '<div />' } },
      { path: '/patients', component: { template: '<div />' } },
      { path: '/patients/new', component: { template: '<div />' } },
      { path: '/patients/:patient_id', component: { template: '<div />' } },
      { path: '/patients/:patient_id/chat/:conversation_id', component: { template: '<div />' } },
    ],
  })
  await router.push('/chat')
  await router.isReady()
})

afterEach((): void => {
  wrappers.splice(0).forEach((wrapper: VueWrapper): void => wrapper.unmount())
  vi.restoreAllMocks()
})

async function mountSidebar(): Promise<VueWrapper> {
  const wrapper: VueWrapper = mount(DoctorsSidebar, { global: { plugins: [router] }, attachTo: document.body })
  wrappers.push(wrapper)
  await flushPromises()
  return wrapper
}

describe('Menu: Patients and Evidence', (): void => {
  it('has two sections and no filled button', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSidebar()

    expect(wrapper.get('.doctors-sidebar-patients .doctors-sidebar-section-label').text()).toBe('Patients')
    expect(wrapper.get('.doctors-sidebar-evidence .doctors-sidebar-section-label').text()).toBe('Evidence')
    expect(wrapper.find('.doctors-sidebar-primary-action').exists()).toBe(false)
    expect(wrapper.text()).toContain('New patient')
    expect(wrapper.text()).toContain('New evidence chat')
    expect(wrapper.text()).not.toContain('Ctrl K')
  })

  it('lists the five most recent patients, never their chats, and marks two as wide-screen only', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSidebar()

    const rows = wrapper.findAll('.doctors-sidebar-patient')
    expect(rows).toHaveLength(5)
    expect(rows[0]?.text()).toContain('Patient 1')
    expect(rows.filter((row) => row.classes().includes('is-wide-only'))).toHaveLength(2)
    expect(wrapper.get('.doctors-sidebar-patients').text()).not.toContain('HbA1c trend')
  })

  it('keeps patient chats out of the Evidence section', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSidebar()

    const history: string = wrapper.get('.doctors-sidebar-list').text()
    expect(history).toContain('Statins in CKD')
    expect(history).not.toContain('HbA1c trend 1')
  })

  it('opens the patient pop-up when a patient is picked, without changing the menu', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSidebar()
    const before: string = wrapper.get('.doctors-sidebar-list').html()

    await wrapper.findAll('.doctors-sidebar-patient')[1]?.trigger('click')
    expect(useMedaskDoctorsUiStore().patientSheetPatientId).toBe('patient-2')
    expect(router.currentRoute.value.path).toBe('/chat')
    expect(wrapper.get('.doctors-sidebar-list').html()).toBe(before)
  })

  it('highlights the patient whose record or chat is open', async (): Promise<void> => {
    await router.push('/patients/patient-3/chat/pchat-3-a')
    const wrapper: VueWrapper = await mountSidebar()

    const active = wrapper.findAll('.doctors-sidebar-patient.is-active')
    expect(active).toHaveLength(1)
    expect(active[0]?.text()).toContain('Patient 3')
  })

  it('opens each section’s own search', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSidebar()
    const ui = useMedaskDoctorsUiStore()

    await wrapper.get('.doctors-sidebar-patients .doctors-sidebar-search').trigger('click')
    expect(ui.searchMode).toBe('patients')
    ui.closeSearch()
    await wrapper.get('.doctors-sidebar-evidence .doctors-sidebar-search').trigger('click')
    expect(ui.searchMode).toBe('evidence')
  })
})

describe('Search patients and Search evidence', (): void => {
  async function mountSearch(mode: 'patients' | 'evidence'): Promise<VueWrapper> {
    await useMedaskDoctorsPatientsStore().loadPatients()
    const wrapper: VueWrapper = mount(DoctorsSearchModal, { global: { plugins: [router] }, attachTo: document.body })
    wrappers.push(wrapper)
    useMedaskDoctorsUiStore().openSearch({ mode })
    await flushPromises()
    return wrapper
  }

  it('finds patients only, by name or condition, with the number of chats', async (): Promise<void> => {
    const search = vi.spyOn(medaskDoctorsApiClient, 'search')
    const wrapper: VueWrapper = await mountSearch('patients')
    expect(wrapper.get('.doctors-search-group-label').text()).toBe('Recent patients')
    expect(wrapper.findAll('.doctors-search-row')).toHaveLength(6)

    await wrapper.get('.doctors-search-input').setValue('diabetes')
    await flushPromises()
    const rows = wrapper.findAll('.doctors-search-row')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.text()).toContain('Patient 1')
    expect(rows[0]?.text()).toContain('2 chats')
    expect(search).not.toHaveBeenCalled()
  })

  it('opens the patient pop-up from a patient result', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSearch('patients')

    await wrapper.findAll('.doctors-search-row')[2]?.trigger('click')
    const ui = useMedaskDoctorsUiStore()
    expect(ui.patientSheetPatientId).toBe('patient-3')
    expect(ui.isSearchOpen).toBe(false)
    expect(router.currentRoute.value.path).toBe('/chat')
  })

  it('says so when no patient matches', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSearch('patients')

    await wrapper.get('.doctors-search-input').setValue('sharma')
    await flushPromises()
    expect(wrapper.text()).toContain('No patients match "sharma"')
    expect(wrapper.text()).toContain('Search looks at patient names and conditions.')
  })

  it('returns evidence chats only, dropping patients and patient chats the server sends back', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient, 'search').mockResolvedValue([
      { type: 'chat', id: 'evidence-1', title: 'Statins in CKD', meta: 'Chat' },
      { type: 'chat', id: 'pchat-1-a', title: 'HbA1c trend 1', meta: 'Chat' },
      { type: 'patient', id: 'patient-1', title: 'Patient 1', meta: '', initials: 'P1', avatar_tone: 'navy' },
    ])
    const wrapper: VueWrapper = await mountSearch('evidence')

    await wrapper.get('.doctors-search-input').setValue('a')
    await flushPromises()
    const rows = wrapper.findAll('.doctors-search-row')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.text()).toContain('Statins in CKD')
    expect(wrapper.get('.doctors-search-group-label').text()).toBe('Evidence chats')
  })

  it('opens the evidence search on Ctrl K', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(DoctorsSearchModal, { global: { plugins: [router] }, attachTo: document.body })
    wrappers.push(wrapper)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(useMedaskDoctorsUiStore().searchMode).toBe('evidence')
    expect(wrapper.get('[role="dialog"]').attributes('aria-label')).toBe('Search evidence')
  })
})

describe('Patient pop-up', (): void => {
  async function mountSheet(patientId: string): Promise<VueWrapper> {
    const wrapper: VueWrapper = mount(DoctorsPatientSheet, { global: { plugins: [router] }, attachTo: document.body })
    wrappers.push(wrapper)
    useMedaskDoctorsUiStore().openPatientSheet({ patientId })
    await flushPromises()
    return wrapper
  }

  it('lists the patient’s chats with a link to the record', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSheet('patient-2')

    expect(wrapper.get('.doctors-patient-sheet-name').text()).toBe('Patient 2')
    expect(wrapper.get('.doctors-patient-sheet-count').text()).toBe('Chats · 2')
    expect(wrapper.findAll('.doctors-patient-sheet-chat')).toHaveLength(2)

    await wrapper.findAll('.doctors-patient-sheet-chat')[1]?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/patients/patient-2/chat/pchat-2-b')
    expect(useMedaskDoctorsUiStore().patientSheetPatientId).toBeNull()
  })

  it('starts an empty new chat for the patient', async (): Promise<void> => {
    const createChat = vi.spyOn(medaskDoctorsApiClient.patients, 'createChat').mockResolvedValue({ conversation_id: 'pchat-new' })
    const wrapper: VueWrapper = await mountSheet('patient-2')

    await wrapper.get('.doctors-patient-sheet-new').trigger('click')
    await flushPromises()
    expect(createChat).toHaveBeenCalledWith('patient-2')
    expect(router.currentRoute.value.path).toBe('/patients/patient-2/chat/pchat-new')
  })

  it('starts a consultation recording for the patient and closes, beside New chat', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountSheet('patient-2')
    const transcribe = useMedaskDoctorsTranscribeStore()

    const foot = wrapper.get('.doctors-patient-sheet-foot')
    expect(foot.findAll('button').map((button) => button.text())).toEqual([
      expect.stringContaining('Transcribe'),
      expect.stringContaining('New chat'),
    ])
    await wrapper.get('.doctors-patient-sheet-transcribe').trigger('click')
    await flushPromises()

    expect(transcribe.phase).not.toBe('idle')
    expect(useMedaskDoctorsUiStore().patientSheetPatientId).toBeNull()
  })

  it('invites the first chat when the patient has none', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture(2, { chats: [] }))
    const wrapper: VueWrapper = await mountSheet('patient-2')

    expect(wrapper.text()).toContain('No chats yet')
    expect(wrapper.get('.doctors-patient-sheet-count').text()).toBe('Chats · 0')
  })

  it('closes on Esc, on a tap outside, and when the doctor moves to another screen', async (): Promise<void> => {
    const ui = useMedaskDoctorsUiStore()
    const wrapper: VueWrapper = await mountSheet('patient-2')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(ui.patientSheetPatientId).toBeNull()

    ui.openPatientSheet({ patientId: 'patient-2' })
    await flushPromises()
    await wrapper.get('.doctors-patient-sheet-backdrop').trigger('click')
    expect(ui.patientSheetPatientId).toBeNull()

    ui.openPatientSheet({ patientId: 'patient-2' })
    await router.push('/patients')
    await flushPromises()
    expect(ui.patientSheetPatientId).toBeNull()
  })
})
