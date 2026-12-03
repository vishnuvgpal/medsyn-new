import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'

import DoctorsPatientContextDrawer from '@/components/medask-doctors/patients/DoctorsPatientContextDrawer.vue'
import DoctorsPatientNoteDialog from '@/components/medask-doctors/patients/DoctorsPatientNoteDialog.vue'
import type { DoctorsPatient, DoctorsPatientReport, DoctorsPatientVisit } from '@/types/medaskDoctorsPatients'

const VISIT: DoctorsPatientVisit = {
  id: 'v1',
  date: '2026-04-20',
  dateLabel: 'Apr 20, 2026',
  relativeLabel: '2 days ago',
  notes: 'BP 148/92 in clinic.',
  plan: 'Recheck renal panel in 2 weeks.',
  attachments: ['Echocardiogram'],
}

const REPORT = { id: 'r1', title: 'Echocardiogram', uploadedLabel: 'Uploaded Apr 20, 2026' } as DoctorsPatientReport

const PATIENT = {
  id: 'ravi-kumar',
  name: 'Ravi Kumar',
  age: 58,
  sex: 'M',
  primaryConditions: ['Type 2 Diabetes'],
  secondaryConditions: [],
  importantNotes: 'Metformin intolerance.',
  reports: [REPORT],
  visits: [VISIT],
  chats: [],
} as unknown as DoctorsPatient

const wrappers: VueWrapper[] = []

function mountDrawer(props: { isCovered?: boolean } = {}): VueWrapper {
  const wrapper: VueWrapper = mount(DoctorsPatientContextDrawer, {
    props: { isOpen: true, patient: PATIENT, ...props },
    global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
  })
  wrappers.push(wrapper)
  return wrapper
}

afterEach((): void => {
  wrappers.splice(0).forEach((wrapper: VueWrapper): void => wrapper.unmount())
})

describe('patient context panel', (): void => {
  it('asks the chat to show the note and the report, and does not link away', async (): Promise<void> => {
    const wrapper: VueWrapper = mountDrawer()

    await wrapper.find('.doctors-patient-context-visit .doctors-patient-context-link').trigger('click')
    await wrapper.find('.doctors-patient-context-reports button').trigger('click')

    expect(wrapper.emitted('viewVisit')?.[0]).toEqual([VISIT])
    expect(wrapper.emitted('viewReport')?.[0]).toEqual([REPORT])
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.find('.doctors-patient-context-reports a').exists()).toBe(false)
  })

  it('leaves Escape to the note or report that is open on top of it', (): void => {
    const covered: VueWrapper = mountDrawer({ isCovered: true })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(covered.emitted('close')).toBeUndefined()

    const open: VueWrapper = mountDrawer()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(open.emitted('close')).toHaveLength(1)
  })
})

describe('visit note opened over a chat', (): void => {
  it('shows the note, the plan and the attachments, to read only', (): void => {
    const wrapper: VueWrapper = mount(DoctorsPatientNoteDialog, { props: { visit: VISIT } })
    wrappers.push(wrapper)

    expect(wrapper.text()).toContain('Visit note · Apr 20, 2026')
    expect(wrapper.text()).toContain('BP 148/92 in clinic.')
    expect(wrapper.text()).toContain('Recheck renal panel in 2 weeks.')
    expect(wrapper.text()).toContain('Echocardiogram')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })
})
