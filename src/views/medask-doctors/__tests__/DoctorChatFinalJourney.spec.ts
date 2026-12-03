import type { Mock } from 'vitest'
import type { MedaskDoctorsApiConversation } from '@/types/medaskDoctors'
import type { RecordedChatRequest } from '@/lib/__tests__/chatStreamTestDoubles'
import { defineComponent, h } from 'vue'
import { RouterView, createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import {
  createChatApi,
  createChatTestStore,
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import { useReloadConfirmation } from '@/composables/useReloadConfirmation'
import DoctorsConfirmDialog from '@/components/medask-doctors/shared/DoctorsConfirmDialog.vue'
import DoctorChatActiveView from '@/views/medask-doctors/DoctorChatActiveView.vue'
import DoctorChatEmptyView from '@/views/medask-doctors/DoctorChatEmptyView.vue'
import { medaskDoctorsChatApiKey } from '@/api/medaskDoctorsChatApi'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import type {
  ChatStreamFetchRecording,
  ScriptedChatStream,
} from '@/lib/__tests__/chatStreamTestDoubles'

const COMPLETE_A: string =
  'event: control\ndata: {"type":"completed","data":{"response":"Answer Alpha"}}\n\n'
afterEach((): void => {
  vi.unstubAllGlobals()
  medaskDoctorsApiClient.clearTokens()
})
it('final runnable frontend journey: two answers, switch, cancel reload, return, delete one, sign out', async (): Promise<void> => {
  const api: MedaskDoctorsChatApi = createChatApi()
  const { store, pinia }: ReturnType<typeof createChatTestStore> =
    createChatTestStore({ api })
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
  const reloadPage: Mock<() => void> = vi.fn<() => void>()
  const host: ReturnType<typeof defineComponent> = defineComponent({
    setup(): () => ReturnType<typeof h> {
      useReloadConfirmation({ reloadPage })
      return (): ReturnType<typeof h> =>
        h('div', [h(RouterView), h(DoctorsConfirmDialog)])
    },
  })
  const alpha: ScriptedChatStream = createScriptedChatStream()
  const beta: ScriptedChatStream = createScriptedChatStream()
  const recording: ChatStreamFetchRecording = stubChatStreamFetch({
    scriptedChatStreamsByConversationId: new Map([
      ['A', [alpha]],
      ['B', [beta]],
    ]),
  })
  await router.push('/chat/A')
  const wrapper: ReturnType<typeof mount> = mount(host, {
    global: {
      plugins: [pinia, router],
      provide: { [medaskDoctorsChatApiKey as symbol]: api },
    },
  })
  try {
    await flushPromises()
    await wrapper.get('textarea').setValue('Question Alpha')
    await wrapper.get('.doctors-composer-send').trigger('click')
    await flushPromises()
    alpha.sendFrame({
      frame: 'event: delta\ndata: {"type":"delta","text":"Alpha partial"}\n\n',
    })
    await flushPromises()
    await router.push('/chat/B')
    await flushPromises()
    await wrapper.get('textarea').setValue('Question Beta')
    await wrapper.get('.doctors-composer-send').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.doctors-sidebar-chat-status')).toHaveLength(2)
    const event: KeyboardEvent = new KeyboardEvent('keydown', {
      key: 'r',
      ctrlKey: true,
      cancelable: true,
    })
    window.dispatchEvent(event)
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(wrapper.get('[role="dialog"]').text()).toContain(
      '2 answers are still being written',
    )
    await wrapper.get('.doctors-confirm-cancel').trigger('click')
    expect(reloadPage).not.toHaveBeenCalled()
    expect(
      recording.requests.every(
        (request: RecordedChatRequest): boolean => !request.signal.aborted,
      ),
    ).toBe(true)
    alpha.sendFrame({ frame: COMPLETE_A })
    alpha.end()
    await flushPromises()
    expect(wrapper.findAll('.doctors-sidebar-chat-status')).toHaveLength(1)
    // Hold only the returning GET so the browser transcript is visible before server refresh.
    api.conversations.get = (): Promise<MedaskDoctorsApiConversation> =>
      new Promise((): void => undefined)
    await router.push('/chat/A')
    await flushPromises()
    expect(wrapper.get('.doctors-message-list').text()).toContain(
      'Answer Alpha',
    )
    expect(wrapper.get('.doctors-message-list').text()).not.toContain(
      'Question Beta',
    )
    await store.deleteConversation({ conversationId: 'A' })
    await flushPromises()
    expect(recording.requests[1]?.signal.aborted).toBe(false)
    expect(store.isConversationAwaitingAnswer({ conversationId: 'B' })).toBe(
      true,
    )
    vi.stubGlobal(
      'fetch',
      async (): Promise<Response> =>
        new Response(JSON.stringify({ data: null })),
    )
    await useMedaskDoctorsAuthStore().signOut()
    await flushPromises()
    expect(recording.requests[1]?.signal.aborted).toBe(true)
    expect(store.chatAccess).toBe('closed')
    expect(store.conversations).toEqual([])
    expect(wrapper.findAll('.doctors-message-row')).toHaveLength(0)
    expect(wrapper.findAll('.doctors-sidebar-chat-status')).toHaveLength(0)
  } finally {
    wrapper.unmount()
    store.resetForSignOut()
  }
})
