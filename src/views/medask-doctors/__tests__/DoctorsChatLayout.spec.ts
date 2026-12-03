import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'

import type {
  DoctorsConversationDocument,
  DoctorsDocumentStatus,
  DoctorsMessageStatus,
  DoctorsConversationSummary,
} from '@/types/medaskDoctors'
import {
  createChatApi,
  createChatTestStore,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import type { MedaskDoctorsApiMessage } from '@/types/medaskDoctors'
let chatApi: MedaskDoctorsChatApi
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { createDoctorsRoutes } from '@/router'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import DoctorChatEmptyView from '@/views/medask-doctors/DoctorChatEmptyView.vue'
import DoctorChatActiveView from '@/views/medask-doctors/DoctorChatActiveView.vue'
import DoctorSettingsView from '@/views/medask-doctors/DoctorSettingsView.vue'
import DoctorsPatientsView from '@/views/medask-doctors/DoctorsPatientsView.vue'
import DoctorPatientNewView from '@/views/medask-doctors/DoctorPatientNewView.vue'
import DoctorPatientDetailView from '@/views/medask-doctors/DoctorPatientDetailView.vue'
import DoctorPatientChatView from '@/views/medask-doctors/DoctorPatientChatView.vue'

vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLE_PATIENTS', 'true')
vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLE_SETTINGS', 'true')

/** Configure one synthetic transcript row for composition coverage. */
interface BuildLayoutMessageOptions {
  readonly id: string
  readonly status?: DoctorsMessageStatus
}

/** Build an assistant row after deterministic API loading settles.
 * @param options - Synthetic identity and message presentation state.
 * @returns A complete long, nonclinical transcript row.
 */
function buildLayoutMessage({
  id,
  status = 'completed',
}: BuildLayoutMessageOptions): MedaskDoctorsApiMessage {
  return {
    id,
    role: 'assistant',
    status,
    content: 'Layout-only reference paragraph. '.repeat(80),
    conversation_id: 'layout-conversation-1',
    request_id: 'req',
    lattice_message_id: null,
    lattice_conversation_id: null,
    model_name: null,
    tokens_in: null,
    tokens_out: null,
    latency_ms: null,
    error_code: null,
    error_message: null,
  }
}

/** Configure one synthetic library row without a clock or network dependency. */
interface BuildLayoutDocumentOptions {
  readonly id: string
  readonly status?: DoctorsDocumentStatus
}

/** Build a local document for real-component composition tests.
 * @param options - Synthetic identity and ready/uploading/failed state.
 * @returns A complete library row with stable timestamps and status metadata.
 */
function buildLayoutDocument({
  id,
  status = 'ready',
}: BuildLayoutDocumentOptions): DoctorsConversationDocument {
  return {
    id,
    conversationId: 'layout-conversation-1',
    documentName: `Layout-only-${id}.pdf`,
    documentType: 'pdf',
    documentSizeInMb: null,
    documentSizeInBytes: null,
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-10-01T10:00:00Z',
    status,
    progress: status === 'ready' ? 100 : 0,
    errorLabel: status === 'failed' ? 'Layout fixture upload failed' : null,
  }
}

/** Select an actual route component and the transcript populated after loading. */
interface MountChatLayoutOptions {
  readonly path?: string
  readonly messages?: MedaskDoctorsApiMessage[]
}

const wrappers: VueWrapper[] = []

/** Mount the real shell/sidebar/headers/composer/docs/message chain.
 * Only external API calls are replaced; store lifecycle and route components run.
 * @param options - Actual route and synthetic settled transcript.
 * @returns A mounted real view; afterEach owns unmount and browser-state cleanup.
 */
async function mountChatLayout({
  path = '/chat',
  messages = [],
}: MountChatLayoutOptions = {}): Promise<VueWrapper> {
  chatApi.conversations.listMessages = async (): Promise<
    MedaskDoctorsApiMessage[]
  > => messages
  const router: ReturnType<typeof createRouter> = createRouter({
    history: createMemoryHistory(),
    routes: createDoctorsRoutes(),
  })
  await router.push(path)
  await router.isReady()
  const component: typeof DoctorChatEmptyView | typeof DoctorChatActiveView =
    path === '/chat' ? DoctorChatEmptyView : DoctorChatActiveView
  const wrapper: VueWrapper = mount(component, {
    props: path === '/chat' ? {} : { conversation_id: 'layout-conversation-1' },
    global: { plugins: [router] },
  })
  wrappers.push(wrapper)
  await flushPromises()
  await nextTick()
  return wrapper
}

beforeEach((): void => {
  localStorage.clear()
  chatApi = createChatApi()
  createChatTestStore({ api: chatApi })
  const auth: ReturnType<typeof useMedaskDoctorsAuthStore> =
    useMedaskDoctorsAuthStore()
  auth.starterPrompts = [
    {
      id: 'layout-starter',
      icon: 'info',
      title: 'Layout-only starter',
      prompt: 'Synthetic question',
    },
  ]
  // The patient screens read through the shared client; keep them off the network.
  vi.spyOn(medaskDoctorsApiClient.patients, 'list').mockResolvedValue([])
  vi.spyOn(medaskDoctorsApiClient.patients, 'get').mockResolvedValue({
    id: 'layout-patient-1',
    initials: 'LP',
    avatarTone: 'navy',
    name: 'Layout Patient',
    age: 50,
    sex: 'F',
    mrn: '1',
    addedLabel: 'Added today',
    primaryConditions: [],
    secondaryConditions: [],
    importantNotes: '',
    reports: [],
    visits: [],
    chats: [],
    lastSeenLabel: 'Not seen yet',
    oneLineSummary: '50F',
  })
  ;(chatApi.conversations.list = vi.fn(
    chatApi.conversations.list,
  )).mockResolvedValue([])
  ;(chatApi.conversations.get = vi.fn(
    chatApi.conversations.get,
  )).mockResolvedValue({
    id: 'layout-conversation-1',
    doctor_id: 'layout-doctor',
    lattice_conversation_id: null,
    title: 'Layout-only conversation',
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
  })
  ;(chatApi.conversations.listMessages = vi.fn(
    chatApi.conversations.listMessages,
  )).mockResolvedValue([])
  ;(chatApi.conversationDocuments.list = vi.fn(
    chatApi.conversationDocuments.list,
  )).mockResolvedValue([])
  ;(chatApi.conversationDocuments.remove = vi.fn(
    chatApi.conversationDocuments.remove,
  )).mockResolvedValue(undefined)
  ;(chatApi.doctorsMe.usage = vi.fn(chatApi.doctorsMe.usage)).mockResolvedValue(
    {
      used_percentage: 10,
      resets_at_label: 'Synthetic reset',
    },
  )
  ;(chatApi.doctorsMe.sidebarSummary = vi.fn(
    chatApi.doctorsMe.sidebarSummary,
  )).mockResolvedValue({
    doctor_name: 'Layout-only doctor',
    specialty_label: 'Synthetic',
    location_label: 'Fixture',
    initials: 'LF',
  })
})

afterEach((): void => {
  wrappers.splice(0).forEach((wrapper: VueWrapper): void => wrapper.unmount())
  vi.restoreAllMocks()
  vi.clearAllMocks()
  localStorage.clear()
  document.body.style.overflow = ''
})

describe('DoctorsChatLayout real composition', (): void => {
  it.each(['/chat', '/chat/layout-conversation-1'])(
    'renders empty and active chat with the real bounded shell: %s',
    async (path: string): Promise<void> => {
      const wrapper: VueWrapper = await mountChatLayout({ path })
      expect(wrapper.get('.doctors-sidebar-shell').classes()).toContain(
        'doctors-sidebar-shell--viewport-bounded',
      )
      expect(wrapper.get('.doctors-sidebar').classes()).toContain(
        'doctors-sidebar--viewport-bounded',
      )
      const label: string =
        path === '/chat' ? 'Conversation starters' : 'Conversation messages'
      expect(
        wrapper.get(`[aria-label="${label}"]`).attributes('tabindex'),
      ).toBe('0')
      expect(
        wrapper.find('.doctors-chat-column > .doctors-composer-root').exists(),
      ).toBe(true)
      expect(
        wrapper.findComponent({ name: 'DoctorsSourceDrawer' }).exists(),
      ).toBe(false)
    },
  )

  it('renders long and status-specific messages without another transcript scroller', async (): Promise<void> => {
    const messages: MedaskDoctorsApiMessage[] = Array.from(
      { length: 40 },
      (_value: unknown, index: number): MedaskDoctorsApiMessage =>
        buildLayoutMessage({ id: `layout-message-${index}` }),
    )
    messages[0] = {
      ...buildLayoutMessage({ id: 'layout-wide' }),
      content:
        '| Column | Other |\n| --- | --- |\n| Long reference | Value |\n\n```text\nLayout-only wide code\n```',
    }
    const wrapper: VueWrapper = await mountChatLayout({
      path: '/chat/layout-conversation-1',
      messages,
    })
    expect(wrapper.findAll('.doctors-message-row')).toHaveLength(40)
    expect(
      wrapper.find('.doctors-chat-active-body .doctors-message-list').exists(),
    ).toBe(true)
    expect(wrapper.find('table').exists()).toBe(true)
    expect(wrapper.find('pre').exists()).toBe(true)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    chatApi.conversations.listMessages = async (): Promise<
      MedaskDoctorsApiMessage[]
    > =>
      ['streaming', 'completed', 'interrupted', 'failed'].map(
        (status: string): MedaskDoctorsApiMessage =>
          buildLayoutMessage({
            id: status,
            status: status as DoctorsMessageStatus,
          }),
      )
    await store.loadConversation({ conversationId: 'layout-conversation-1' })
    await nextTick()
    expect(wrapper.text()).toContain('This answer was interrupted')
    expect(wrapper.text()).toContain('This answer could not be completed')
  })

  it('retains natural allocation for every non-chat shell caller', async (): Promise<void> => {
    const router: ReturnType<typeof createRouter> = createRouter({
      history: createMemoryHistory(),
      routes: createDoctorsRoutes(),
    })
    await router.push('/settings')
    await router.isReady()
    for (const component of [DoctorSettingsView, DoctorsPatientsView, DoctorPatientDetailView]) {
      const wrapper: VueWrapper = mount(component, {
        global: { plugins: [router] },
        props: component === DoctorPatientDetailView ? { patient_id: 'layout-patient-1' } : {},
      })
      wrappers.push(wrapper)
      await flushPromises()
      expect(wrapper.get('.doctors-sidebar-shell').classes()).not.toContain(
        'doctors-sidebar-shell--viewport-bounded',
      )
      expect(wrapper.get('.doctors-sidebar').classes()).not.toContain(
        'doctors-sidebar--viewport-bounded',
      )
      if (component === DoctorSettingsView) {
        expect(wrapper.find('form').exists()).toBe(true)
        expect(wrapper.findAll('.doctors-settings-nav a')).toHaveLength(5)
        expect(wrapper.text()).toContain('Save changes')
      }
      wrapper.unmount()
      wrappers.pop()
    }
  })

  it('shows the new patient form as a page of its own, without the menu', async (): Promise<void> => {
    const router: ReturnType<typeof createRouter> = createRouter({
      history: createMemoryHistory(),
      routes: createDoctorsRoutes(),
    })
    await router.push('/patients/new')
    await router.isReady()
    const wrapper: VueWrapper = mount(DoctorPatientNewView, {
      global: { plugins: [router] },
    })
    wrappers.push(wrapper)
    await flushPromises()
    expect(wrapper.find('.doctors-sidebar-shell').exists()).toBe(false)
    expect(wrapper.get('form.doctors-patient-new-card').text()).toContain('Create a patient record')
  })

  it('gives the patient chat the same bounded shell as the general chat', async (): Promise<void> => {
    const router: ReturnType<typeof createRouter> = createRouter({
      history: createMemoryHistory(),
      routes: createDoctorsRoutes(),
    })
    await router.push('/patients/layout-patient-1/chat/layout-conversation-1')
    await router.isReady()
    const wrapper: VueWrapper = mount(DoctorPatientChatView, {
      global: { plugins: [router] },
      props: { patient_id: 'layout-patient-1', conversation_id: 'layout-conversation-1' },
    })
    wrappers.push(wrapper)
    await flushPromises()
    expect(wrapper.get('.doctors-sidebar-shell').classes()).toContain(
      'doctors-sidebar-shell--viewport-bounded',
    )
    expect(wrapper.get('.doctors-sidebar').classes()).toContain(
      'doctors-sidebar--viewport-bounded',
    )
  })

  it('keeps document tabs and upload error content inside real composition', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountChatLayout({
      path: '/chat/layout-conversation-1',
    })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const documents: DoctorsConversationDocument[] = Array.from(
      { length: 30 },
      (_value: unknown, index: number): DoctorsConversationDocument =>
        buildLayoutDocument({
          id: `layout-document-${index}`,
          status: index === 0 ? 'failed' : index === 1 ? 'uploading' : 'ready',
        }),
    )
    store.conversationDocuments = documents
    store.conversations = Array.from(
      { length: 100 },
      (_value: unknown, index: number): DoctorsConversationSummary => ({
        id: `layout-conversation-${index}`,
        title: `Layout-only history ${index}`,
        last_message_preview: null,
        updated_at: '2026-10-01T10:00:00Z',
        createdAt: null,
        is_patient_scoped: false,
        patient_id: null,
      }),
    )
    await nextTick()
    expect(wrapper.findAll('.doctors-doc-card')).toHaveLength(30)
    expect(
      wrapper.findAllComponents({ name: 'DoctorsSidebarChatItem' }),
    ).toHaveLength(100)
    expect(
      wrapper.get('[aria-label="Documents and sources"]').text(),
    ).toContain('Layout fixture upload failed')
    await wrapper.get('.doctors-docs-tab:nth-child(2)').trigger('click')
    expect(wrapper.find('[aria-label="Documents and sources"]').exists()).toBe(
      true,
    )
    // The panel starts closed. The top bar button opens it; its own close button closes it.
    await wrapper.get('.doctors-chat-topbar-action').trigger('click')
    expect(store.isDocumentsPanelOpen).toBe(true)
    await wrapper.get('.doctors-docs-close').trigger('click')
    expect(store.isDocumentsPanelOpen).toBe(false)
  })

  it('retains mode options and attachment actions inside bounded composition', async (): Promise<void> => {
    const wrapper: VueWrapper = await mountChatLayout({
      path: '/chat/layout-conversation-1',
    })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.conversationDocuments = Array.from(
      { length: 20 },
      (_value: unknown, index: number): DoctorsConversationDocument =>
        buildLayoutDocument({
          id: `layout-chip-${index}`,
          status: index === 0 ? 'failed' : 'ready',
        }),
    )
    store.conversationDocuments.forEach(
      (document: DoctorsConversationDocument): void =>
        store.attachConversationDocument({
          conversationDocumentId: document.id,
        }),
    )
    await nextTick()
    expect(wrapper.findAll('.doctors-composer-chip-remove')).toHaveLength(20)
    await wrapper.get('.doctors-composer-chip-remove').trigger('click')
    expect(wrapper.findAll('.doctors-composer-chip-remove')).toHaveLength(19)
    await wrapper.get('.doctors-mode-chip').trigger('click')
    expect(wrapper.findAll('[role="option"]')).toHaveLength(5)
    await wrapper.get('[role="option"]:last-child').trigger('click')
    expect(store.agentSpeedMode).toBe('researcher')
    expect(wrapper.get('.doctors-composer-disclaimer').text()).toContain(
      'Always verify before clinical use',
    )
  })
})

describe('Layout fixture branches', (): void => {
  it.each([
    undefined,
    'completed',
    'streaming',
    'interrupted',
    'failed',
  ] as const)(
    'builds message status %s',
    (status: DoctorsMessageStatus | undefined): void => {
      const message: MedaskDoctorsApiMessage = buildLayoutMessage({
        id: 'layout-message',
        status,
      })
      expect(message.status).toBe(status ?? 'completed')
      expect(message.role).toBe('assistant')
      expect(message.content).toBe(
        'Layout-only reference paragraph. '.repeat(80),
      )
    },
  )
  it.each([undefined, 'ready', 'uploading', 'failed'] as const)(
    'builds document status %s',
    (status: DoctorsDocumentStatus | undefined): void => {
      const document: DoctorsConversationDocument = buildLayoutDocument({
        id: 'layout-document',
        status,
      })
      expect(document.status).toBe(status ?? 'ready')
      expect(document.createdAt).toBe('2026-10-01T10:00:00Z')
      expect(document.updatedAt).toBe(document.createdAt)
      expect(document.progress).toBe(
        status === undefined || status === 'ready' ? 100 : 0,
      )
      expect(document.errorLabel).toBe(
        status === 'failed' ? 'Layout fixture upload failed' : null,
      )
      expect(document.documentSizeInMb).toBeNull()
      expect(document.documentSizeInBytes).toBeNull()
    },
  )
})
