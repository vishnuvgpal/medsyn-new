import type { AskQuestionResult } from '@/types/medaskDoctors'
import type { Deferred } from '@/lib/__tests__/chatStreamTestDoubles'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import DoctorsSidebar from '@/components/medask-doctors/chat/DoctorsSidebar.vue'
import DoctorsSidebarChatItem from '@/components/medask-doctors/chat/DoctorsSidebarChatItem.vue'
import {
  createChatApi,
  createChatTestStore,
  createDeferred,
  createScriptedChatStream,
  seedLoadedConversation,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'

enableAutoUnmount(afterEach)
afterEach((): void => {
  vi.unstubAllGlobals()
})
/** Mount real sidebar rows over real transcripts, replacing only HTTP operations. */
interface SidebarTestSetup {
  readonly api: ReturnType<typeof createChatApi>
  readonly store: ReturnType<typeof createChatTestStore>['store']
  readonly wrapper: ReturnType<typeof mount>
  readonly alpha: ReturnType<typeof createScriptedChatStream>
  readonly beta: ReturnType<typeof createScriptedChatStream>
  readonly recording: ReturnType<typeof stubChatStreamFetch>
  readonly row: (
    conversationId: string,
  ) => import('@vue/test-utils').VueWrapper | undefined
}
async function setup(): Promise<SidebarTestSetup> {
  const api: ReturnType<typeof createChatApi> = createChatApi()
  const { store, pinia }: ReturnType<typeof createChatTestStore> =
    createChatTestStore({ api })
  await seedLoadedConversation({
    api,
    store,
    conversationId: 'A',
    title: 'Alpha',
  })
  await seedLoadedConversation({
    api,
    store,
    conversationId: 'B',
    title: 'Beta',
  })
  const router: ReturnType<typeof createRouter> = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/chat', component: { template: '<div />' } }],
  })
  await router.push('/chat')
  const wrapper: ReturnType<typeof mount> = mount(DoctorsSidebar, {
    global: {
      plugins: [pinia, router],
      stubs: {
        DoctorsUsageCard: true,
        DoctorsProfileFooter: true,
        DoctorsIcon: true,
      },
    },
  })
  const alpha: ReturnType<typeof createScriptedChatStream> =
    createScriptedChatStream()
  const beta: ReturnType<typeof createScriptedChatStream> =
    createScriptedChatStream()
  const recording: ReturnType<typeof stubChatStreamFetch> = stubChatStreamFetch(
    {
      scriptedChatStreamsByConversationId: new Map([
        ['A', [alpha]],
        ['B', [beta]],
      ]),
    },
  )
  function row(
    conversationId: string,
  ): import('@vue/test-utils').VueWrapper | undefined {
    return wrapper
      .findAllComponents(DoctorsSidebarChatItem)
      .find(
        (
          item: import('@vue/test-utils').VueWrapper<
            InstanceType<typeof DoctorsSidebarChatItem>
          >,
        ): boolean => item.props('conversation').id === conversationId,
      )
  }
  return { api, store, wrapper, alpha, beta, recording, row }
}
const COMPLETED: string =
  'event: control\ndata: {"type":"completed","data":{"response":"Answer"}}\n\n'
describe('a.2 DoctorsSidebar answering status', (): void => {
  it('A12 marks only the conversation whose answer is in progress', async (): Promise<void> => {
    const { store, alpha, row }: Awaited<ReturnType<typeof setup>> =
      await setup()
    void store.askQuestion({ conversationId: 'A', question: 'Q' })
    await flushPromises()
    alpha.sendFrame({
      frame: 'event: delta\ndata: {"type":"delta","text":"partial"}\n\n',
    })
    await flushPromises()
    expect(row('A')?.find('[role="status"]').text()).toBe('Answering…')
    expect(row('B')?.find('time').exists()).toBe(true)
    expect(row('B')?.find('[role="status"]').exists()).toBe(false)
    store.resetForSignOut()
  })
  it.each([
    { id: 'A13', frame: COMPLETED },
    {
      id: 'A14',
      frame:
        'event: control\ndata: {"type":"error","code":"upstream_error","message":"Failed"}\n\n',
    },
    { id: 'A15', frame: 'event: control\ndata: {"type":"done"}\n\n' },
  ])(
    '$id restores the date on terminal settlement',
    async (options: { id: string; frame: string }): Promise<void> => {
      const { store, alpha, row }: Awaited<ReturnType<typeof setup>> =
        await setup()
      const asking: Promise<AskQuestionResult> = store.askQuestion({
        conversationId: 'A',
        question: 'Q',
      })
      await flushPromises()
      alpha.sendFrame({ frame: options.frame })
      alpha.end()
      await asking
      await flushPromises()
      expect(row('A')?.find('time').exists()).toBe(true)
      expect(row('A')?.find('[role="status"]').exists()).toBe(false)
    },
  )
  it('A16 A17 returns to the date while DELETE is pending, removes A only on success', async (): Promise<void> => {
    const { api, store, row, recording }: Awaited<ReturnType<typeof setup>> =
      await setup()
    const remove: Deferred<void> = createDeferred<void>()
    api.conversations.remove = (): Promise<void> => remove.promise
    void store.askQuestion({ conversationId: 'A', question: 'Q' })
    void store.askQuestion({ conversationId: 'B', question: 'Q' })
    await flushPromises()
    const deleting: Promise<void> = store.deleteConversation({
      conversationId: 'A',
    })
    await flushPromises()
    expect(recording.requests[0]?.signal.aborted).toBe(true)
    expect(row('A')?.find('time').exists()).toBe(true)
    expect(row('A')?.find('[role="status"]').exists()).toBe(false)
    remove.resolve()
    await deleting
    await flushPromises()
    expect(row('A')).toBeUndefined()
    expect(row('B')?.find('[role="status"]').exists()).toBe(true)
    store.resetForSignOut()
  })
  it('A18 shows the date after a failed delete reopens a fresh transcript', async (): Promise<void> => {
    const { api, store, row }: Awaited<ReturnType<typeof setup>> = await setup()
    void store.askQuestion({ conversationId: 'A', question: 'Q' })
    await flushPromises()
    api.conversations.remove = async (): Promise<void> => {
      throw new Error('boom')
    }
    await expect(
      store.deleteConversation({ conversationId: 'A' }),
    ).rejects.toThrow('boom')
    await flushPromises()
    expect(row('A')?.find('time').exists()).toBe(true)
    expect(row('A')?.find('[role="status"]').exists()).toBe(false)
  })
  it('A19 clears each row independently as its own answer settles', async (): Promise<void> => {
    const { store, alpha, beta, row }: Awaited<ReturnType<typeof setup>> =
      await setup()
    void store.askQuestion({ conversationId: 'A', question: 'Q' })
    void store.askQuestion({ conversationId: 'B', question: 'Q' })
    await flushPromises()
    alpha.sendFrame({ frame: COMPLETED })
    alpha.end()
    await flushPromises()
    expect(row('A')?.find('[role="status"]').exists()).toBe(false)
    expect(row('B')?.find('[role="status"]').exists()).toBe(true)
    beta.sendFrame({ frame: COMPLETED })
    beta.end()
    await flushPromises()
    expect(row('B')?.find('[role="status"]').exists()).toBe(false)
  })
})
