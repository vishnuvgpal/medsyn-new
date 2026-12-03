import type { Mock } from 'vitest'
import type { RecordedChatRequest } from '@/lib/__tests__/chatStreamTestDoubles'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { useReloadConfirmation } from '@/composables/useReloadConfirmation'
import {
  createChatApi,
  createChatTestStore,
  createScriptedChatStream,
  seedLoadedConversation,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import DoctorsConfirmDialog from '@/components/medask-doctors/shared/DoctorsConfirmDialog.vue'

/** Dispatch a cancelable shortcut through the real window listener. */
function reloadKey(
  options: KeyboardEventInit = { key: 'r', ctrlKey: true },
): KeyboardEvent {
  const event: KeyboardEvent = new KeyboardEvent('keydown', {
    ...options,
    cancelable: true,
  })
  window.dispatchEvent(event)
  return event
}
enableAutoUnmount(afterEach)
afterEach((): void => {
  vi.unstubAllGlobals()
})
/** Mount the real dialog and lifecycle listener with an injected reload action. */
interface ReloadHostOptions {
  readonly count: number
}
interface ReloadTestSetup {
  readonly wrapper: ReturnType<typeof mount>
  readonly store: ReturnType<typeof createChatTestStore>['store']
  readonly ui: ReturnType<typeof useMedaskDoctorsUiStore>
  readonly reloadPage: Mock<() => void>
  readonly alpha: ReturnType<typeof createScriptedChatStream>
  readonly beta: ReturnType<typeof createScriptedChatStream>
  readonly recording: ReturnType<typeof stubChatStreamFetch>
}
async function setup(options: ReloadHostOptions): Promise<ReloadTestSetup> {
  const api: ReturnType<typeof createChatApi> = createChatApi()
  const { store, pinia }: ReturnType<typeof createChatTestStore> =
    createChatTestStore({ api })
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
  for (const conversationId of ['A', 'B'].slice(0, options.count)) {
    await seedLoadedConversation({ api, store, conversationId })
    void store.askQuestion({ conversationId, question: 'Q' })
  }
  await flushPromises()
  const reloadPage: Mock<() => void> = vi.fn<() => void>()
  const host: ReturnType<typeof defineComponent> = defineComponent({
    setup(): () => ReturnType<typeof h> {
      useReloadConfirmation({ reloadPage })
      return (): ReturnType<typeof h> => h(DoctorsConfirmDialog)
    },
  })
  const wrapper: ReturnType<typeof mount> = mount(host, {
    global: { plugins: [pinia] },
  })
  return {
    wrapper,
    store,
    ui: useMedaskDoctorsUiStore(),
    reloadPage,
    alpha,
    beta,
    recording,
  }
}
describe('a.3 reload confirmation', (): void => {
  it('A7 lets the browser reload when no answer is in progress', async (): Promise<void> => {
    const { wrapper, reloadPage }: Awaited<ReturnType<typeof setup>> =
      await setup({ count: 0 })
    expect(reloadKey().defaultPrevented).toBe(false)
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(reloadPage).not.toHaveBeenCalled()
  })
  it('A8 A10 opens the app danger modal with singular copy, without reloading', async (): Promise<void> => {
    const { wrapper, reloadPage }: Awaited<ReturnType<typeof setup>> =
      await setup({ count: 1 })
    expect(reloadKey({ key: 'r', metaKey: true }).defaultPrevented).toBe(true)
    await flushPromises()
    expect(wrapper.find('[role="dialog"]').attributes('aria-label')).toBe(
      'Reload and stop answers in progress?',
    )
    expect(wrapper.find('.doctors-confirm-body').text()).toBe(
      '1 answer is still being written. If you reload this page now, they stop, and only the text written so far is kept.',
    )
    expect(wrapper.find('.doctors-confirm-cancel').text()).toBe(
      'Keep answering',
    )
    expect(wrapper.find('.doctors-confirm-accept').text()).toBe(
      'Reload and stop answers',
    )
    expect(wrapper.find('.doctors-confirm-danger').exists()).toBe(true)
    expect(reloadPage).not.toHaveBeenCalled()
  })
  it('A9 states how many answers would stop', async (): Promise<void> => {
    const { wrapper }: Awaited<ReturnType<typeof setup>> = await setup({
      count: 2,
    })
    reloadKey({ key: 'F5' })
    await flushPromises()
    expect(wrapper.text()).toContain('2 answers are still being written')
  })
  it.each([
    { id: 'A11', selector: '.doctors-confirm-cancel' },
    { id: 'A12', selector: '.doctors-confirm-backdrop' },
  ])(
    '$id keeps every answer running on cancellation',
    async (options: { id: string; selector: string }): Promise<void> => {
      const {
        wrapper,
        store,
        recording,
        reloadPage,
      }: Awaited<ReturnType<typeof setup>> = await setup({
        count: 2,
      })
      reloadKey()
      await flushPromises()
      await wrapper.find(options.selector).trigger('click')
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(store.awaitingAnswerConversationCount).toBe(2)
      expect(
        recording.requests.every(
          (request: RecordedChatRequest): boolean => !request.signal.aborted,
        ),
      ).toBe(true)
      expect(reloadPage).not.toHaveBeenCalled()
      store.resetForSignOut()
    },
  )
  it.each([false, true])(
    'A13 A15 reloads once on confirmation, answers already settled: %s',
    async (settled: boolean): Promise<void> => {
      const { wrapper, alpha, reloadPage }: Awaited<ReturnType<typeof setup>> =
        await setup({ count: 1 })
      reloadKey()
      await flushPromises()
      if (settled) {
        alpha.sendFrame({
          frame:
            'event: control\ndata: {"type":"completed","data":{"response":"Answer"}}\n\n',
        })
        alpha.end()
        await flushPromises()
      }
      await wrapper.find('.doctors-confirm-accept').trigger('click')
      await flushPromises()
      expect(reloadPage).toHaveBeenCalledTimes(1)
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    },
  )
  it('A14 keeps another open dialog and does not reload', async (): Promise<void> => {
    const { wrapper, ui, reloadPage }: Awaited<ReturnType<typeof setup>> =
      await setup({ count: 1 })
    ui.openConfirmDialog({
      title: 'Delete chat?',
      body: 'Delete',
      confirm_label: 'Delete',
      cancel_label: 'Cancel',
      danger: true,
      on_confirm(): void {},
    })
    expect(reloadKey().defaultPrevented).toBe(true)
    await flushPromises()
    expect(wrapper.text()).toContain('Delete chat?')
    expect(reloadPage).not.toHaveBeenCalled()
  })
  it('A16 removes its listener on unmount', async (): Promise<void> => {
    const { wrapper, ui }: Awaited<ReturnType<typeof setup>> = await setup({
      count: 1,
    })
    wrapper.unmount()
    expect(reloadKey().defaultPrevented).toBe(false)
    expect(ui.confirmDialog).toBe(null)
  })
})
