import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Router } from 'vue-router'

import { MedaskDoctorsApiError, medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import { createChatApi, createChatTestStore } from '@/lib/__tests__/chatStreamTestDoubles'
import { createDoctorsRoutes } from '@/router'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsPatient } from '@/types/medaskDoctorsPatients'
import DoctorPatientChatView from '@/views/medask-doctors/DoctorPatientChatView.vue'
import DoctorPatientDetailView from '@/views/medask-doctors/DoctorPatientDetailView.vue'
import DoctorPatientNewView from '@/views/medask-doctors/DoctorPatientNewView.vue'
import DoctorsPatientsView from '@/views/medask-doctors/DoctorsPatientsView.vue'

vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLE_PATIENTS', 'true')

function patientFixture(overrides: Partial<DoctorsPatient> = {}): DoctorsPatient {
  return {
    id: 'ravi-kumar',
    initials: 'RK',
    avatarTone: 'navy',
    name: 'Ravi Kumar',
    age: 58,
    sex: 'M',
    mrn: '10442',
    addedLabel: 'Added Feb 2026',
    primaryConditions: ['Type 2 Diabetes'],
    secondaryConditions: ['Hyperlipidaemia'],
    importantNotes: 'Metformin intolerance',
    reports: [
      { id: 'r1', title: 'Echocardiogram', kind: 'pdf', sizeLabel: 'PDF · 2.3 MB', uploadedLabel: 'Uploaded Apr 20, 2026', status: 'ready', progress: 100 },
      { id: 'r2', title: 'Scan_0412.jpg', kind: 'image', sizeLabel: 'Image · 3.2 MB', uploadedLabel: 'Uploaded today', status: 'unreadable', progress: 100 },
    ],
    visits: [
      { id: 'v1', date: '2026-04-20', dateLabel: 'Apr 20, 2026', relativeLabel: '2 days ago', notes: 'BP 148/92 in clinic.', plan: 'Add empagliflozin.', attachments: [] },
    ],
    chats: [{ id: 'chat-a', title: 'Review of recent HbA1c trend', preview: 'Should we escalate', timeLabel: '2 hours ago' }],
    lastSeenLabel: 'Seen 2 days ago',
    oneLineSummary: '58M · T2DM, HTN',
    ...overrides,
  }
}

const SHELL_STUB = { template: '<div class="shell-stub"><slot /></div>' }
const wrappers: VueWrapper[] = []
let router: Router
let chatApi: MedaskDoctorsChatApi

async function mountAt(path: string, component: Parameters<typeof mount>[0], props: Record<string, string> = {}): Promise<VueWrapper> {
  await router.push(path)
  await router.isReady()
  const wrapper: VueWrapper = mount(component, {
    props,
    global: { plugins: [router], stubs: { DoctorsSidebarShell: SHELL_STUB } },
  })
  wrappers.push(wrapper)
  await flushPromises()
  return wrapper
}

beforeEach((): void => {
  chatApi = createChatApi()
  createChatTestStore({ api: chatApi })
  router = createRouter({ history: createMemoryHistory(), routes: createDoctorsRoutes() })
})

afterEach((): void => {
  wrappers.splice(0).forEach((wrapper: VueWrapper): void => wrapper.unmount())
  vi.restoreAllMocks()
})

describe('Patients list', (): void => {
  it('invites the first patient when there are none', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'list').mockResolvedValue([])
    const wrapper: VueWrapper = await mountAt('/patients', DoctorsPatientsView)

    expect(wrapper.text()).toContain('No patients yet')
    expect(wrapper.text()).toContain('0 patients')
    expect(wrapper.find('.doctors-patient-card').exists()).toBe(false)
  })

  it('lists patients as cards that open the record, plus a card to add one', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'list').mockResolvedValue([patientFixture()])
    const wrapper: VueWrapper = await mountAt('/patients', DoctorsPatientsView)

    const cards = wrapper.findAll('a.doctors-patient-card')
    expect(cards).toHaveLength(2)
    expect(cards[0]?.attributes('href')).toBe('/patients/ravi-kumar')
    expect(cards[0]?.text()).toContain('58 · Male · MRN 10442')
    expect(cards[1]?.attributes('href')).toBe('/patients/new')
    expect(wrapper.text()).toContain('1 patient')
  })

  it('offers Retry when the list cannot be loaded', async (): Promise<void> => {
    const list = vi.spyOn(medaskDoctorsApiClient.patients, 'list').mockRejectedValueOnce(new Error('network'))
    const wrapper: VueWrapper = await mountAt('/patients', DoctorsPatientsView)
    expect(wrapper.text()).toContain('Your patients could not be loaded')

    list.mockResolvedValueOnce([patientFixture()])
    await wrapper.get('.doctors-alert button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('a.doctors-patient-card')).toHaveLength(2)
  })
})

describe('New patient', (): void => {
  it('names both missing details and does not call the server', async (): Promise<void> => {
    const create = vi.spyOn(medaskDoctorsApiClient.patients, 'create')
    const wrapper: VueWrapper = await mountAt('/patients/new', DoctorPatientNewView)

    await wrapper.get('form').trigger('submit')
    expect(wrapper.text()).toContain('Two details need attention')
    expect(wrapper.text()).toContain("Enter the patient's name or an identifier.")
    expect(wrapper.text()).toContain('Enter an age between 0 and 120.')
    expect(wrapper.get('#patient-name').attributes('aria-invalid')).toBe('true')
    expect(create).not.toHaveBeenCalled()
  })

  it('sends conditions as a list and opens the new record', async (): Promise<void> => {
    const create = vi.spyOn(medaskDoctorsApiClient.patients, 'create').mockResolvedValue(patientFixture({ id: 'new-patient' }))
    const wrapper: VueWrapper = await mountAt('/patients/new', DoctorPatientNewView)

    await wrapper.get('#patient-name').setValue('Ravi Kumar')
    await wrapper.get('#patient-age').setValue('58')
    await wrapper.get('#patient-conditions').setValue('Type 2 Diabetes, Hypertension')
    await wrapper.get('input[type="radio"][value="O"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(create).toHaveBeenCalledWith({
      name: 'Ravi Kumar',
      age: 58,
      sex: 'O',
      mrn: '',
      conditions: ['Type 2 Diabetes', 'Hypertension'],
      importantNotes: '',
    })
    expect(router.currentRoute.value.path).toBe('/patients/new-patient')
    expect(useMedaskDoctorsUiStore().toastQueue.map((toast: { message: string }): string => toast.message)).toContain('Patient created')
  })
})

describe('Patient detail', (): void => {
  it('opens on Chats and switches to Reports and Visit notes', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    const wrapper: VueWrapper = await mountAt('/patients/ravi-kumar', DoctorPatientDetailView, { patient_id: 'ravi-kumar' })

    expect(wrapper.get('#patient-tab-chats').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('a.doctors-patient-chat-link').attributes('href')).toBe('/patients/ravi-kumar/chat/chat-a')

    await wrapper.get('#patient-tab-reports').trigger('click')
    expect(wrapper.findAll('.doctors-report-row')).toHaveLength(2)
    expect(wrapper.text()).toContain('Could not read this file')
    expect(wrapper.text()).toContain('Upload a clearer copy')

    await wrapper.get('#patient-tab-visits').trigger('click')
    expect(wrapper.get('.doctors-patient-visit-card').text()).toContain('Plan: Add empagliflozin.')
  })

  it('refuses a file of the wrong type before any upload starts', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    const upload = vi.spyOn(medaskDoctorsApiClient.patients, 'uploadReport')
    const wrapper: VueWrapper = await mountAt('/patients/ravi-kumar', DoctorPatientDetailView, { patient_id: 'ravi-kumar' })
    await wrapper.get('#patient-tab-reports').trigger('click')

    const input = wrapper.get('.doctors-patient-file-input')
    Object.defineProperty(input.element, 'files', { value: [new File(['x'], 'Hospital_PACS_export.zip')] })
    await input.trigger('change')

    expect(wrapper.text()).toContain('Hospital_PACS_export.zip cannot be added')
    expect(wrapper.text()).toContain('up to 50 MB each')
    expect(upload).not.toHaveBeenCalled()
  })

  it('asks before deleting a report', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    const wrapper: VueWrapper = await mountAt('/patients/ravi-kumar', DoctorPatientDetailView, { patient_id: 'ravi-kumar' })
    await wrapper.get('#patient-tab-reports').trigger('click')

    await wrapper.get('.doctors-report-row-delete').trigger('click')
    const dialog = useMedaskDoctorsUiStore().confirmDialog
    expect(dialog?.title).toBe('Delete report?')
    expect(dialog?.body).toContain('"Echocardiogram" will be removed from this patient.')
    expect(dialog?.danger).toBe(true)
  })

  it('says so when the patient record no longer exists', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockRejectedValue(
      new MedaskDoctorsApiError({ message: 'Patient not found', status: 404, code: 'patient_not_found' }),
    )
    const wrapper: VueWrapper = await mountAt('/patients/gone', DoctorPatientDetailView, { patient_id: 'gone' })

    expect(wrapper.text()).toContain('This patient record is no longer available')
    expect(wrapper.find('.doctors-patient-overview').exists()).toBe(false)
  })

  it('opens the tab named in the link from the patient chat', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
    const wrapper: VueWrapper = await mountAt('/patients/ravi-kumar?tab=visits', DoctorPatientDetailView, { patient_id: 'ravi-kumar' })

    expect(wrapper.get('#patient-tab-visits').attributes('aria-selected')).toBe('true')
  })
})

describe('Patient chat', (): void => {
  beforeEach((): void => {
    chatApi.conversations.list = vi.fn(chatApi.conversations.list).mockResolvedValue([])
    chatApi.conversations.get = vi.fn(chatApi.conversations.get).mockResolvedValue({
      id: 'chat-new',
      doctor_id: 'doctor-1',
      lattice_conversation_id: null,
      title: 'New chat',
      created_at: '2026-12-03T10:00:00Z',
      updated_at: '2026-12-03T10:00:00Z',
    })
    chatApi.conversations.listMessages = vi.fn(chatApi.conversations.listMessages).mockResolvedValue([])
    chatApi.conversationDocuments.list = vi.fn(chatApi.conversationDocuments.list).mockResolvedValue([])
    vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue(patientFixture())
  })

  it('invites the first question and says whose details the answer will use', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountAt('/patients/ravi-kumar/chat/chat-new', DoctorPatientChatView, {
      patient_id: 'ravi-kumar',
      conversation_id: 'chat-new',
    })

    expect(wrapper.text()).toContain('Ask about this patient')
    expect(wrapper.get('.doctors-patient-strip').text()).toContain('Ravi Kumar')
    expect(wrapper.get('.doctors-patient-strip').text()).toContain('2 reports')
    expect(wrapper.get('.doctors-composer-input').attributes('placeholder')).toBe('Ask about this patient…')
    expect(wrapper.get('.doctors-patient-chat-heading').text()).toContain('New chat')
    expect(wrapper.get('.doctors-patient-chat-heading .doctors-patient-chip-link').text()).toBe('Ravi Kumar · 58M')
    expect(wrapper.get('.doctors-patient-chat-heading .doctors-patient-chip-link').attributes('href')).toBe('/patients/ravi-kumar')
  })

  it('opens the patient context panel, which leaves out the name and record number', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountAt('/patients/ravi-kumar/chat/chat-new', DoctorPatientChatView, {
      patient_id: 'ravi-kumar',
      conversation_id: 'chat-new',
    })
    const panel = wrapper.get('.doctors-patient-context')
    expect(panel.classes()).not.toContain('is-open')

    await wrapper.get('.doctors-patient-strip-view').trigger('click')
    expect(panel.classes()).toContain('is-open')
    expect(panel.text()).toContain('58 years, male')
    expect(panel.text()).toContain('Type 2 Diabetes')
    expect(panel.get('.doctors-patient-context-body').text()).not.toContain('Ravi Kumar')
    expect(panel.get('.doctors-patient-context-body').text()).not.toContain('10442')
  })
})
