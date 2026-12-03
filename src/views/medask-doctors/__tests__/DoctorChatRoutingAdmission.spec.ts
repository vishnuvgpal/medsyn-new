import type { Deferred } from '@/lib/__tests__/chatStreamTestDoubles'
import { defineComponent } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import {
  createChatApi,
  createChatTestStore,
  createDeferred,
  conversationFixture,
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { medaskDoctorsChatApiKey } from '@/api/medaskDoctorsChatApi'
import DoctorChatActiveView from '@/views/medask-doctors/DoctorChatActiveView.vue'
import DoctorChatEmptyView from '@/views/medask-doctors/DoctorChatEmptyView.vue'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import type { MedaskDoctorsApiConversation } from '@/types/medaskDoctors'
enableAutoUnmount(afterEach)
afterEach((): void => {
  vi.unstubAllGlobals()
})
interface MountRouteOptions {
  readonly api: MedaskDoctorsChatApi
  readonly path: string
  readonly closed?: boolean
}
/** Use actual routed views and composer; stub only shell chrome. */
interface MountedRoute {
  readonly store: ReturnType<typeof createChatTestStore>['store']
  readonly router: ReturnType<typeof createRouter>
  readonly wrapper: ReturnType<typeof mount>
}
async function mountRoute(options: MountRouteOptions): Promise<MountedRoute> {
  const { store, pinia }: ReturnType<typeof createChatTestStore> =
    createChatTestStore({
      api: options.api,
      openAccess: !options.closed,
    })
  const router: ReturnType<typeof createRouter> = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/chat', component: DoctorChatEmptyView },
      {
        path: '/chat/:conversation_id',
        component: DoctorChatActiveView,
        props: true,
      },
    ],
  })
  await router.push(options.path)
  const wrapper: ReturnType<typeof mount> = mount(
    defineComponent({ template: '<RouterView />' }),
    {
      global: {
        plugins: [pinia, router],
        provide: { [medaskDoctorsChatApiKey as symbol]: options.api },
        stubs: {
          DoctorsSidebarShell: { template: '<div><slot /></div>' },
          DoctorsChatTopBar: true,
          DoctorsMobileTopBar: true,
        },
      },
    },
  )
  await flushPromises()
  return { store, router, wrapper }
}
describe('routed history and first-question admission', (): void => {
  it('A122 loads the routed conversation once chat access opens after a hard refresh', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    let lists: number = 0
    let gets: number = 0
    api.conversations.list = async (): Promise<never[]> => {
      lists += 1
      return []
    }
    api.conversations.get = async (
      id: string,
    ): Promise<MedaskDoctorsApiConversation> => {
      gets += 1
      return conversationFixture({ conversationId: id })
    }
    const { store, wrapper }: Awaited<ReturnType<typeof mountRoute>> =
      await mountRoute({
        api,
        path: '/chat/A',
        closed: true,
      })
    expect(lists).toBe(0)
    expect(gets).toBe(0)
    store.openChatAccess()
    await flushPromises()
    expect(lists).toBe(1)
    expect(gets).toBe(1)
    await wrapper.get('textarea').setValue('Q')
    expect(
      wrapper.get('.doctors-composer-send').attributes('disabled'),
    ).toBeUndefined()
    store.resetForSignOut()
  })
  it('A33 does not reselect A after New chat during a delayed sidebar load', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const sidebar: Deferred<MedaskDoctorsApiConversation[]> =
      createDeferred<MedaskDoctorsApiConversation[]>()
    api.conversations.list = (): Promise<MedaskDoctorsApiConversation[]> =>
      sidebar.promise
    const gets: string[] = []
    api.conversations.get = async (
      id: string,
    ): Promise<MedaskDoctorsApiConversation> => {
      gets.push(id)
      return conversationFixture({ conversationId: id })
    }
    let creates: number = 0
    api.conversations.create = async (): Promise<{
      conversation_id: string
      lattice_conversation_id: null
      title: string
      created_at: null
    }> => {
      creates += 1
      return {
        conversation_id: 'C',
        lattice_conversation_id: null,
        title: 'Q',
        created_at: null,
      }
    }
    const { store, router, wrapper }: Awaited<ReturnType<typeof mountRoute>> =
      await mountRoute({
        api,
        path: '/chat/A',
      })
    await router.push('/chat')
    await flushPromises()
    sidebar.resolve([])
    await flushPromises()
    expect(store.activeConversationId).toBe(null)
    expect(gets).toEqual([])
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    stubChatStreamFetch({
      scriptedChatStreamsByConversationId: new Map([['C', [stream]]]),
    })
    await wrapper.get('textarea').setValue('Q')
    await wrapper.get('.doctors-composer-send').trigger('click')
    await flushPromises()
    expect(creates).toBe(1)
    expect(router.currentRoute.value.path).toBe('/chat/C')
    expect(store.activeConversationId).toBe('C')
    expect(gets).toEqual(['C'])
    stream.end()
    store.resetForSignOut()
  })
  it('A34 keeps Send and Enter disabled until history has loaded', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const history: Deferred<MedaskDoctorsApiConversation> =
      createDeferred<MedaskDoctorsApiConversation>()
    api.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      history.promise
    const { wrapper, store }: Awaited<ReturnType<typeof mountRoute>> =
      await mountRoute({ api, path: '/chat/A' })
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map(),
      })
    await wrapper.get('textarea').setValue('Q')
    expect(
      wrapper.get('.doctors-composer-send').attributes('disabled'),
    ).toBeDefined()
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(recording.requests).toEqual([])
    history.resolve(conversationFixture({ conversationId: 'A' }))
    await flushPromises()
    expect(
      wrapper.get('.doctors-composer-send').attributes('disabled'),
    ).toBeUndefined()
    store.resetForSignOut()
  })
  it('A35 sends the New chat question once into the created conversation', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { router, wrapper, store }: Awaited<ReturnType<typeof mountRoute>> =
      await mountRoute({ api, path: '/chat' })
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['C', [stream]]]),
      })
    await wrapper.get('textarea').setValue('Q')
    await wrapper.get('.doctors-composer-send').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/chat/C')
    expect(recording.requests).toHaveLength(1)
    expect(recording.requests[0]?.body.content).toBe('Q')
    stream.end()
    store.resetForSignOut()
  })
  it('A120 starts no history load when a delayed sidebar resolves after sign-out', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const sidebar: Deferred<MedaskDoctorsApiConversation[]> =
      createDeferred<MedaskDoctorsApiConversation[]>()
    api.conversations.list = (): Promise<MedaskDoctorsApiConversation[]> =>
      sidebar.promise
    const gets: string[] = []
    api.conversations.get = async (
      id: string,
    ): Promise<MedaskDoctorsApiConversation> => {
      gets.push(id)
      return conversationFixture({ conversationId: id })
    }
    const { store }: Awaited<ReturnType<typeof mountRoute>> = await mountRoute({
      api,
      path: '/chat/A',
    })
    const logout: Deferred<Response> = createDeferred<Response>()
    vi.stubGlobal('fetch', (): Promise<Response> => logout.promise)
    const signingOut: Promise<void> = useMedaskDoctorsAuthStore().signOut()
    sidebar.resolve([])
    await flushPromises()
    expect(gets).toEqual([])
    expect(store.conversations).toEqual([])
    logout.resolve(new Response(JSON.stringify({ data: null })))
    await signingOut
    medaskDoctorsApiClient.clearTokens()
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'A' }),
    ).toBe(false)
  })
  it('A121 starts no work on route change and Send while access is closed', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const gets: string[] = []
    api.conversations.get = async (
      id: string,
    ): Promise<MedaskDoctorsApiConversation> => {
      gets.push(id)
      return conversationFixture({ conversationId: id })
    }
    const { store, router, wrapper }: Awaited<ReturnType<typeof mountRoute>> =
      await mountRoute({
        api,
        path: '/chat/A',
      })
    const logout: Deferred<Response> = createDeferred<Response>()
    vi.stubGlobal('fetch', (): Promise<Response> => logout.promise)
    const signingOut: Promise<void> = useMedaskDoctorsAuthStore().signOut()
    await router.push('/chat/B')
    await flushPromises()
    await wrapper.get('textarea').setValue('Q')
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(
      wrapper.get('.doctors-composer-send').attributes('disabled'),
    ).toBeDefined()
    expect(gets).toEqual(['A'])
    expect(store.activeConversationId).toBe(null)
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'B' }),
    ).toBe(false)
    logout.resolve(new Response(JSON.stringify({ data: null })))
    await signingOut
    medaskDoctorsApiClient.clearTokens()
  })
})
