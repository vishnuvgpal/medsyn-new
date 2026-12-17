import { defineComponent, h } from 'vue'
import type { SetupContext, VNode } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

vi.mock('@/composables/useClipboard', () => ({
  useClipboard: () => ({ copyText: vi.fn(async (): Promise<boolean> => true) }),
}))

import DoctorChatActiveView from '@/views/medask-doctors/DoctorChatActiveView.vue'
import activeViewSource from '@/views/medask-doctors/DoctorChatActiveView.vue?raw'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsSummaryStore } from '@/plugins/summary/stores/medaskDoctorsSummary'
import { MedaskDoctorsApiError } from '@/api/medaskDoctorsApiClient'
import type { DoctorsClinicalSummary } from '@/types/medaskDoctors'

const DoctorsSidebarShellStub = defineComponent({
  name: 'DoctorsSidebarShell',
  props: { viewportBounded: { type: Boolean, default: false } },
  setup(_props: { viewportBounded: boolean }, context: SetupContext): () => VNode {
    return (): VNode => h('div', {}, context.slots.default?.())
  },
})

const layoutWrappers: VueWrapper[] = []

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/chat/:conversation_id', component: { template: '<div />' } },
    ],
  })
}

function summaryRow(overrides: Partial<DoctorsClinicalSummary> = {}): DoctorsClinicalSummary {
  return {
    id: 'summary-1',
    conversation_id: 'conv-1',
    status: 'pending',
    sections: null,
    also_discussed: null,
    failure_reason: null,
    topic_count: 0,
    exchange_count: 0,
    review_points: [],
    started_at: '2026-10-15T10:00:00.000Z',
    completed_at: null,
    created_at: '2026-10-15T10:00:00.000Z',
    ...overrides,
  }
}

/** Switch the summary plugin on or off, as the bootstrap would (27.b IP-3). */
function setSummaryPlugin(enabled: boolean): void {
  useMedaskDoctorsAuthStore().plugins = { summary: { enabled } }
}

/** Press the summary plugin's own Summarise button in the top bar slot. */
async function pressSummarise(wrapper: VueWrapper): Promise<void> {
  await wrapper.find('.summary-plugin-action').trigger('click')
  await flushPromises()
}

async function mountView() {
  const store = useMedaskDoctorsChatStore()
  vi.spyOn(store, 'loadSidebar').mockResolvedValue(undefined)
  vi.spyOn(store, 'loadConversation').mockResolvedValue(undefined)
  vi.spyOn(store, 'loadConversationDocuments').mockResolvedValue(undefined)

  const router: Router = buildRouter()
  const wrapper = mount(DoctorChatActiveView, {
    props: { conversation_id: 'conv-1' },
    global: {
      plugins: [router],
      stubs: {
        DoctorsSidebarShell: DoctorsSidebarShellStub,
        DoctorsMobileTopBar: { template: '<div><slot /></div>' },
        DoctorsMessageList: true,
        DoctorsStreamingIndicator: true,
        DoctorsComposer: true,
        DoctorsDocumentsPanel: true,
      },
    },
  })
  layoutWrappers.push(wrapper)
  await flushPromises()
  return { wrapper }
}

describe('DoctorChatActiveView summary plugin slots', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    setActivePinia(createPinia())
    setSummaryPlugin(true)
  })

  afterEach((): void => {
    layoutWrappers.splice(0).forEach((wrapper: VueWrapper): void => wrapper.unmount())
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  it('offers no Summarise control when the summary plugin is switched off', async (): Promise<void> => {
    setSummaryPlugin(false)

    const { wrapper } = await mountView()

    expect(wrapper.find('.summary-plugin-action').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'DoctorsSummaryPanel' }).exists()).toBe(false)
  })

  it('offers the Summarise control when the summary plugin is switched on', async (): Promise<void> => {
    const { wrapper } = await mountView()

    expect(wrapper.find('.summary-plugin-action').text()).toContain('Summarise')
  })

  it('the core view imports nothing from the summary plugin', (): void => {
    expect(activeViewSource).not.toMatch(/plugins\/summary/)
    expect(activeViewSource).not.toMatch(/Summar/)
  })

  it('starts a generation and opens the panel on the first Summarise', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockRejectedValue(
      new MedaskDoctorsApiError({ message: 'No summary for this conversation', status: 404, code: null }),
    )
    const create = vi
      .spyOn(medaskDoctorsApiClient.summary, 'create')
      .mockResolvedValue(summaryRow())

    const { wrapper } = await mountView()
    await pressSummarise(wrapper)

    expect(create).toHaveBeenCalledWith('conv-1')
    expect(useMedaskDoctorsSummaryStore().isPanelOpen).toBe(true)
  })

  it('reopens an existing note without generating a second one', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(
      summaryRow({ status: 'ready', sections: [] }),
    )
    const create = vi.spyOn(medaskDoctorsApiClient.summary, 'create')

    const { wrapper } = await mountView()
    await pressSummarise(wrapper)

    expect(create).not.toHaveBeenCalled()
    expect(useMedaskDoctorsSummaryStore().isReady).toBe(true)
  })

  it('does not start a paid generation when reading the summary fails', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockRejectedValue(
      new MedaskDoctorsApiError({ message: 'The summary service is unavailable.', status: 502, code: null }),
    )
    const create = vi.spyOn(medaskDoctorsApiClient.summary, 'create')

    const { wrapper } = await mountView()
    await pressSummarise(wrapper)

    expect(create).not.toHaveBeenCalled()
    expect(wrapper.find('.doctors-summary-error').text()).toContain('The summary service is unavailable.')
  })

  it('shows the error when starting a summary fails', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockRejectedValue(
      new MedaskDoctorsApiError({ message: 'No summary for this conversation', status: 404, code: null }),
    )
    vi.spyOn(medaskDoctorsApiClient.summary, 'create').mockRejectedValue(
      new MedaskDoctorsApiError({ message: 'Monthly summary limit reached.', status: 429, code: null }),
    )

    const { wrapper } = await mountView()
    await pressSummarise(wrapper)

    expect(wrapper.find('.doctors-summary-error').text()).toContain('Monthly summary limit reached.')
  })

  it('clears the previous conversation note when the route changes', async (): Promise<void> => {
    vi.spyOn(medaskDoctorsApiClient.summary, 'get').mockResolvedValue(
      summaryRow({ status: 'ready', sections: [] }),
    )

    const { wrapper } = await mountView()
    await pressSummarise(wrapper)

    await wrapper.setProps({ conversation_id: 'conv-2' })
    await flushPromises()

    const summaryStore = useMedaskDoctorsSummaryStore()
    expect(summaryStore.summary).toBeNull()
    expect(summaryStore.isPanelOpen).toBe(false)
  })
})
