import type { DOMWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import type { SetupContext, VNode } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import {
  createChatApi,
  createChatTestStore,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
let chatApi: MedaskDoctorsChatApi
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import DoctorChatEmptyView from '@/views/medask-doctors/DoctorChatEmptyView.vue'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'

/** Describe the prop observed by isolated view wiring tests. */
interface DoctorsSidebarShellStubProps {
  readonly viewportBounded: boolean
}

/** Preserve the view slot while observing its declared Boolean allocation intent. */
const DoctorsSidebarShellStub: ReturnType<typeof defineComponent> =
  defineComponent({
    name: 'DoctorsSidebarShell',
    props: { viewportBounded: { type: Boolean, default: false } },
    /** Render the actual view children for ownership assertions.
     * @param _props - Allocation intent supplied by the view.
     * @param context - Default slot containing the real view composition.
     * @returns A render function preserving the slot.
     */
    setup(
      _props: DoctorsSidebarShellStubProps,
      context: SetupContext,
    ): () => VNode {
      return (): VNode => h('div', {}, context.slots.default?.())
    },
  })

const layoutWrappers: VueWrapper[] = []

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/chat', component: { template: '<div />' } },
    ],
  })
}

describe('DoctorChatEmptyView', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    chatApi = createChatApi()
    createChatTestStore({ api: chatApi })
  })

  afterEach((): void => {
    layoutWrappers
      .splice(0)
      .forEach((wrapper: VueWrapper): void => wrapper.unmount())
    localStorage.clear()
    document.body.style.overflow = ''
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  it('resets the new-chat lifecycle before hydrating the empty route and mounts the documents panel', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.selectConversation({ conversationId: 'previous' })
    store.attachConversationDocument({
      conversationDocumentId: 'previous-doc',
    })
    chatApi.conversations.list = async (): Promise<never[]> => {
      expect(store.activeConversationId).toBe(null)
      expect(store.pendingAttachmentIds).toEqual([])
      expect(store.starterPrompts).toEqual([])
      return []
    }
    const authStore: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    authStore.starterPrompts = []

    const wrapper: ReturnType<typeof mount> = mount(DoctorChatEmptyView, {
      global: {
        plugins: [buildRouter()],
        stubs: {
          DoctorsSidebarShell: DoctorsSidebarShellStub,
          DoctorsMobileTopBar: { template: '<div><slot /></div>' },
          DoctorsStarterCardGrid: true,
        },
      },
    })
    layoutWrappers.push(wrapper)
    await flushPromises()

    expect(store.activeConversationId).toBe(null)
    expect(store.pendingAttachmentIds).toEqual([])
    expect(
      wrapper
        .findComponent({ name: 'DoctorsDocumentsPanel' })
        .props('conversationId'),
    ).toBe('')
    expect(
      wrapper
        .findComponent({ name: 'DoctorsComposer' })
        .props('conversationId'),
    ).toBe('')
  })
  it('opts into bounded shell and keeps the question area as its own scroll region', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(DoctorChatEmptyView, {
      global: {
        plugins: [buildRouter()],
        stubs: { DoctorsSidebarShell: DoctorsSidebarShellStub },
      },
    })
    layoutWrappers.push(wrapper)
    await flushPromises()
    expect(
      wrapper.getComponent(DoctorsSidebarShellStub).props('viewportBounded'),
    ).toBe(true)
    const body: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get(
      '.doctors-chat-empty-body',
    )
    expect(body.attributes()).toMatchObject({
      tabindex: '0',
      role: 'region',
      'aria-label': 'Conversation starters',
    })
    const content: Omit<DOMWrapper<Element>, 'exists'> = body.get(
      '.doctors-chat-empty-content',
    )
    // The new empty state is the question alone: no logo, intro text or starter cards.
    expect(content.find('h1').text()).toBe('What is the clinical question?')
    expect(content.find('.doctors-chat-empty-logo').exists()).toBe(false)
    expect(content.find('.doctors-chat-empty-copy').exists()).toBe(false)
    expect(
      wrapper.findComponent({ name: 'DoctorsStarterCardGrid' }).exists(),
    ).toBe(false)
    expect(body.findComponent({ name: 'DoctorsComposer' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'DoctorsComposer' }).exists()).toBe(
      true,
    )
  })
})
