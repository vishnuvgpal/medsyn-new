import { createApp, defineComponent } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DoctorChatActiveView from '@/views/medask-doctors/DoctorChatActiveView.vue'
import { medaskDoctorsChatApiKey } from '@/api/medaskDoctorsChatApi'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import type { MedaskDoctorsApiConversation } from '@/types/medaskDoctors'

const adapter: MedaskDoctorsChatApi = {
  conversations: {
    async list(): Promise<never[]> {
      return []
    },
    async get(id: string): Promise<MedaskDoctorsApiConversation> {
      return {
        id,
        title: id,
        doctor_id: 'doctor',
        lattice_conversation_id: null,
        created_at: null,
        updated_at: null,
      }
    },
    async listMessages(): Promise<never[]> {
      return []
    },
    async create(): Promise<never> {
      throw new Error('unused')
    },
    async rename(): Promise<never> {
      throw new Error('unused')
    },
    async remove(): Promise<void> {},
  },
  conversationDocuments: {
    async list(): Promise<never[]> {
      return []
    },
    async upload(): Promise<never> {
      throw new Error('unused')
    },
    async remove(): Promise<void> {},
  },
  doctorsMe: {
    async usage(): Promise<{
      used_percentage: number
      resets_at_label: string
    }> {
      return { used_percentage: 0, resets_at_label: '' }
    },
    async sidebarSummary(): Promise<{
      doctor_name: string
      specialty_label: string
      location_label: string
      initials: string
    }> {
      return {
        doctor_name: 'D',
        specialty_label: '',
        location_label: '',
        initials: 'D',
      }
    },
  },
  chat: {
    buildStreamUrl(id: string): string {
      return `/conversations/${id}/chat/stream`
    },
    buildStreamHeaders(): Record<string, string> {
      return {}
    },
  },
}
describe('routed conversation lifetime', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals()
  })
  it('A32 A122 loads after access opens and keeps answering across routed switches', async (): Promise<void> => {
    const pinia: ReturnType<typeof createPinia> = createPinia()
    const app: ReturnType<typeof createApp> = createApp({})
    app.use(pinia)
    app.provide(medaskDoctorsChatApiKey, adapter)
    setActivePinia(pinia)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const router: ReturnType<typeof createRouter> = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/chat/:conversation_id',
          component: DoctorChatActiveView,
          props: true,
        },
      ],
    })
    await router.push('/chat/A')
    const wrapper: ReturnType<typeof mount> = mount(
      defineComponent({ template: '<RouterView />' }),
      {
        global: {
          plugins: [pinia, router],
          provide: { [medaskDoctorsChatApiKey as symbol]: adapter },
          stubs: {
            DoctorsSidebarShell: { template: '<div><slot /></div>' },
            DoctorsChatTopBar: true,
            DoctorsMobileTopBar: true,
          },
        },
      },
    )
    await flushPromises()
    expect(store.activeConversationId).toBe(null)
    store.openChatAccess()
    await flushPromises()
    expect(store.activeConversationId).toBe('A')
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined
    let signal: AbortSignal | null | undefined
    vi.stubGlobal(
      'fetch',
      async (_url: string, init: RequestInit): Promise<Response> => {
        signal = init.signal
        return new Response(
          new ReadableStream({
            start(value: ReadableStreamDefaultController<Uint8Array>): void {
              controller = value
            },
          }),
        )
      },
    )
    await wrapper.get('textarea').setValue('Question')
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    await router.push('/chat/B')
    await flushPromises()
    controller!.enqueue(
      new TextEncoder().encode(
        'event: control\ndata: {"type":"completed","data":{"response":"Answer A"}}\n\n',
      ),
    )
    controller!.close()
    await flushPromises()
    expect(signal?.aborted).toBe(false)
    expect(wrapper.text()).not.toContain('Answer A')
    // Server refresh is authoritative only after local work settles; defer its history
    // while returning so the browser transcript remains the observable result.
    const originalGet: (
      conversationId: string,
    ) => Promise<MedaskDoctorsApiConversation> = adapter.conversations.get
    adapter.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      new Promise((): void => undefined)
    await router.push('/chat/A')
    await flushPromises()
    expect(wrapper.text()).toContain('Answer A')
    adapter.conversations.get = originalGet
    wrapper.unmount()
    store.resetForSignOut()
  })
})
