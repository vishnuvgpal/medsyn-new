import type { DOMWrapper } from '@vue/test-utils'
import type { Router } from 'vue-router'
import { defineComponent, h } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import type { DoctorsConversationSummary } from '@/types/medaskDoctors'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import {
  createChatApi,
  createChatTestStore,
} from '@/lib/__tests__/chatStreamTestDoubles'
import DoctorsSidebar from '@/components/medask-doctors/chat/DoctorsSidebar.vue'
import sidebarSource from '@/components/medask-doctors/chat/DoctorsSidebar.vue?raw'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/chat', component: { template: '<div />' } },
      { path: '/patients', component: { template: '<div />' } },
    ],
  })
}

const wrappers: VueWrapper[] = []

describe('DoctorsSidebar scrollbar styling', (): void => {
  it('shares thin token-coloured scrollbars across sidebar-owned scrollers', (): void => {
    expect(sidebarSource).toMatch(
      /\.doctors-sidebar,\s*\.doctors-sidebar-list,\s*\.doctors-sidebar-scroll,\s*:deep\(\.doctors-profile-menu\) \{[^}]*scrollbar-width: thin;[^}]*scrollbar-color: color-mix\(in srgb, var\(--text-quaternary\) 32%, transparent\) transparent;/s,
    )
    expect(sidebarSource).toContain('&::-webkit-scrollbar-track')
    expect(sidebarSource).toContain('&::-webkit-scrollbar-thumb')
    expect(sidebarSource).toContain('background-clip: padding-box;')
    expect(sidebarSource).toContain('border-radius: 999px;')
  })

  it('increases thumb visibility on hover and keyboard focus', (): void => {
    expect(sidebarSource).toMatch(
      /&:hover,\s*&:focus-within \{[^}]*scrollbar-color: color-mix\(in srgb, var\(--text-quaternary\) 60%, transparent\) transparent;/s,
    )
  })

  it('restores native scrollbar colors and sizing in forced-colors mode', (): void => {
    expect(sidebarSource).toMatch(
      /@media \(forced-colors: active\) \{.*scrollbar-width: auto;\s*scrollbar-color: auto;/s,
    )
  })
})

describe('DoctorsSidebar logo', (): void => {
  it('renders the MedSyn logo in the sidebar header', (): void => {
    setActivePinia(createPinia())
    useMedaskDoctorsChatStore().openChatAccess()
    const wrapper: VueWrapper = mount(DoctorsSidebar, {
      global: { plugins: [buildRouter()] },
    })
    wrappers.push(wrapper)
    const logo: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get(
      '.doctors-sidebar-logo-card img',
    )
    expect(logo.attributes('alt')).toBe('MedSyn')
    expect(logo.attributes('src')).toContain('medsyn-logo')
  })
})

describe('DoctorsSidebar grouped history', (): void => {
  afterEach((): void => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  it('renders only nonempty groups using real rows and unique labelled headings', async (): Promise<void> => {
    setActivePinia(createPinia())
    useMedaskDoctorsChatStore().openChatAccess()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 0, 3, 12))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.conversations = [
      {
        id: 'older',
        title: 'Older synthetic',
        createdAt: new Date(2026, 11, 20, 12).toISOString(),
        updated_at: '2030-01-01T00:00:00Z',
        last_message_preview: null,
        is_patient_scoped: false,
        patient_id: null,
      },
      {
        id: 'today',
        title: 'Today synthetic',
        createdAt: new Date(2027, 0, 3, 12).toISOString(),
        updated_at: '1970-01-01T00:00:00Z',
        last_message_preview: null,
        is_patient_scoped: false,
        patient_id: null,
      },
      {
        id: 'week',
        title: 'Week synthetic',
        createdAt: new Date(2027, 0, 2, 12).toISOString(),
        updated_at: '2030-01-01T00:00:00Z',
        last_message_preview: null,
        is_patient_scoped: false,
        patient_id: null,
      },
    ]
    const options: {
      global: {
        plugins: Router[]
        stubs: {
          DoctorsUsageCard: boolean
          DoctorsProfileFooter: boolean
          DoctorsIcon: boolean
        }
      }
    } = {
      global: {
        plugins: [buildRouter()],
        stubs: {
          DoctorsUsageCard: true,
          DoctorsProfileFooter: true,
          DoctorsIcon: true,
        },
      },
    }
    const host: ReturnType<typeof defineComponent> = defineComponent({
      setup(): () => ReturnType<typeof h> {
        return (): ReturnType<typeof h> =>
          h('div', [h(DoctorsSidebar), h(DoctorsSidebar)])
      },
    })
    const pair: ReturnType<typeof mount> = mount(host, options)
    const first: import('@vue/test-utils').VueWrapper<
      InstanceType<typeof DoctorsSidebar>
    > = pair.findAllComponents(DoctorsSidebar)[0]!
    const second: import('@vue/test-utils').VueWrapper<
      InstanceType<typeof DoctorsSidebar>
    > = pair.findAllComponents(DoctorsSidebar)[1]!
    expect(
      first
        .findAll('h2')
        .map((heading: DOMWrapper<HTMLHeadingElement>): string =>
          heading.text(),
        ),
    ).toEqual(['Today', 'This week', 'Older'])
    expect(
      first
        .findAll('section')
        .map((section: DOMWrapper<HTMLElement>): string =>
          section.find('.doctors-sidebar-chat-title').text(),
        ),
    ).toEqual(['Today synthetic', 'Week synthetic', 'Older synthetic'])
    expect(
      first
        .findAll('h2')
        .map((heading: DOMWrapper<HTMLHeadingElement>): string | undefined =>
          heading.attributes('id'),
        ),
    ).not.toEqual(
      second
        .findAll('h2')
        .map((heading: DOMWrapper<HTMLHeadingElement>): string | undefined =>
          heading.attributes('id'),
        ),
    )
    store.conversations = []
    await flushPromises()
    expect(first.findAll('section')).toHaveLength(0)
    pair.unmount()
  })
})

describe('DoctorsSidebar authentication hydration', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
    useMedaskDoctorsChatStore().openChatAccess()
  })

  afterEach((): void => {
    wrappers.splice(0).forEach((wrapper: VueWrapper): void => wrapper.unmount())
    vi.clearAllMocks()
    localStorage.clear()
    document.body.style.overflow = ''
    vi.restoreAllMocks()
  })

  it('waits for refresh-token hydration before loading protected sidebar data', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    createChatTestStore({ api })
    const authStore: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    let sidebarLoads: number = 0
    api.conversations.list = async (): Promise<never[]> => {
      sidebarLoads += 1
      return []
    }

    wrappers.push(
      mount(DoctorsSidebar, {
        global: {
          plugins: [buildRouter()],
          stubs: {
            DoctorsSidebarChatItem: true,
            DoctorsUsageCard: true,
            DoctorsProfileFooter: true,
            DoctorsIcon: true,
          },
        },
      }),
    )
    await flushPromises()

    expect(sidebarLoads).toBe(0)

    // Mirrors hydrate(): bootstrap succeeds, a JWT-backed session is set, and
    // only then is hydration marked complete in the finally block.
    authStore.session = { id: 'jwt-session', expires_at: '' }
    await flushPromises()
    expect(sidebarLoads).toBe(0)

    authStore.isHydrated = true
    await flushPromises()
    expect(sidebarLoads).toBe(1)
  })
  it('exposes keyboard-scrollable history without changing row actions', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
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
    const wrapper: VueWrapper = mount(DoctorsSidebar, {
      global: { plugins: [buildRouter()] },
    })
    wrappers.push(wrapper)
    await flushPromises()
    const history: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get(
      '.doctors-sidebar-list',
    )
    expect(history.attributes()).toMatchObject({
      tabindex: '0',
      role: 'region',
      'aria-label': 'Conversation history',
    })
    expect(
      history.findAllComponents({ name: 'DoctorsSidebarChatItem' }),
    ).toHaveLength(100)
    expect(history.text()).toContain('Layout-only history 99')
    expect(history.text()).toContain('Older')
    expect(history.text()).toContain('Date unavailable')
  })
})
