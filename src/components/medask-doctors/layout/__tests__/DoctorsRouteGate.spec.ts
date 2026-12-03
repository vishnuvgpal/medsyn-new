import type { Router } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'

import {
  createChatApi,
  createChatTestStore,
  seedLoadedConversation,
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import DoctorsRouteGate from '@/components/medask-doctors/layout/DoctorsRouteGate.vue'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

vi.mock(
  '@/components/medask-doctors/shared/DoctorsConfirmDialog.vue',
  (): { default: { template: string } } => ({
    default: { template: '<div />' },
  }),
)
vi.mock(
  '@/components/medask-doctors/shared/DoctorsSearchModal.vue',
  (): { default: { template: string } } => ({
    default: { template: '<div />' },
  }),
)
vi.mock(
  '@/components/medask-doctors/shared/DoctorsToastHost.vue',
  (): { default: { template: string } } => ({
    default: { template: '<div />' },
  }),
)

function createTestRouter(): Router {
  return createRouter({
    history: createWebHistory(),
    routes: [
      {
        path: '/',
        component: DoctorsRouteGate,
        children: [
          { path: '', redirect: 'login' },
          {
            path: 'login',
            name: 'doctors-sign-in',
            component: { template: '<div />' },
            meta: { unauthOnly: true },
          },
          {
            path: 'chat',
            name: 'doctors-chat-empty',
            component: { template: '<div />' },
            meta: { requiresDoctorSession: true },
          },
        ],
      },
    ],
  })
}

describe('DoctorsRouteGate — isSignedIn watcher', (): void => {
  it('a.3 A17 asks before a keyboard reload while an answer is in progress', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store, pinia }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const router: ReturnType<typeof createTestRouter> = createTestRouter()
    useMedaskDoctorsAuthStore().isHydrated = true
    await router.push('/login')
    const wrapper: ReturnType<typeof mount> = mount(DoctorsRouteGate, {
      global: { plugins: [pinia, router] },
    })
    try {
      await seedLoadedConversation({ api, store, conversationId: 'A' })
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([
          ['A', [createScriptedChatStream()]],
        ]),
      })
      void store.askQuestion({ conversationId: 'A', question: 'Q' })
      await flushPromises()
      const event: KeyboardEvent = new KeyboardEvent('keydown', {
        key: 'r',
        ctrlKey: true,
        cancelable: true,
      })
      window.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
      expect(useMedaskDoctorsUiStore().confirmDialog?.title).toBe(
        'Reload and stop answers in progress?',
      )
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      expect(useMedaskDoctorsUiStore().confirmDialog).toBe(null)
      expect(store.awaitingAnswerConversationCount).toBe(1)
    } finally {
      wrapper.unmount()
      store.resetForSignOut()
      vi.unstubAllGlobals()
    }
  })
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('replaces to doctors-sign-in when session is cleared while authenticated', async (): Promise<void> => {
    const router: ReturnType<typeof createTestRouter> = createTestRouter()
    const authStore: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()

    authStore.isHydrated = true

    // Arrange: start with an active session on the chat page.
    authStore.session = { id: 'jwt-session', expires_at: '' }
    await router.push('/chat')

    mount(DoctorsRouteGate, {
      global: { plugins: [router] },
    })
    await flushPromises()

    // Act: clear the session — isSignedIn transitions true → false.
    authStore.session = null
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('doctors-sign-in')
  })

  it('does not redirect to sign-in when session is already null on mount', async (): Promise<void> => {
    const router: ReturnType<typeof createTestRouter> = createTestRouter()
    const authStore: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()

    authStore.isHydrated = true

    // Arrange: unauthenticated from the start — watcher guard (wasSignedIn && !isNowSignedIn)
    // can never be true because isSignedIn never transitions from true to false.
    authStore.session = null
    await router.push('/login')

    mount(DoctorsRouteGate, {
      global: { plugins: [router] },
    })
    await flushPromises()

    // Re-assign null — Vue ref detects no change, watcher does not fire.
    authStore.session = null
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('doctors-sign-in')
    // Critically: no unexpected navigation away from login.
    expect(router.currentRoute.value.path).toBe('/login')
  })
  it('restores body overflow when mobile sidebar closes and gate unmounts', async (): Promise<void> => {
    const router: ReturnType<typeof createTestRouter> = createTestRouter()
    const auth: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    auth.session = { id: 'layout-session', expires_at: '' }
    auth.isHydrated = true

    await router.push('/chat')
    const wrapper: ReturnType<typeof mount> = mount(DoctorsRouteGate, {
      global: { plugins: [router] },
    })
    const ui: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()
    try {
      await flushPromises()
      ui.toggleMobileSidebar()
      await flushPromises()
      expect(document.body.style.overflow).toBe('hidden')
      ui.closeMobileSidebar()
      await flushPromises()
      expect(document.body.style.overflow).toBe('')
      ui.toggleMobileSidebar()
      await flushPromises()
      expect(document.body.style.overflow).toBe('hidden')
    } finally {
      wrapper.unmount()
    }
    expect(document.body.style.overflow).toBe('')
  })
})
