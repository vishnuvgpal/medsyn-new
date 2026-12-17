import type { Mock } from 'vitest'
import type {
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiMessage,
  ReadonlyDoctorsMessage,
} from '@/types/medaskDoctors'
import type { DOMWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import type { SetupContext, VNode } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

const copyText: Mock<() => Promise<boolean>> = vi.fn(
  async (): Promise<boolean> => true,
)

const printHtml: Mock<(params: { html: string }) => void> = vi.fn()

vi.mock(
  '@/composables/usePrintDocument',
  (): { usePrintDocument: () => { printHtml: typeof printHtml } } => ({
    usePrintDocument: (): { printHtml: typeof printHtml } => ({ printHtml }),
  }),
)

vi.mock(
  '@/composables/useClipboard',
  (): { useClipboard: () => { copyText: Mock<() => Promise<boolean>> } } => ({
    useClipboard: (): { copyText: Mock<() => Promise<boolean>> } => ({
      copyText,
    }),
  }),
)

import {
  createChatApi,
  createChatTestStore,
  createScriptedChatStream,
  stubChatStreamFetch,
  conversationFixture,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
let chatApi: MedaskDoctorsChatApi
import DoctorChatActiveView from '@/views/medask-doctors/DoctorChatActiveView.vue'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type {
  DoctorsConversationDocument,
  MedaskDoctorsApiConversationDocument,
} from '@/types/medaskDoctors'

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
      { path: '/chat/:conversation_id', component: { template: '<div />' } },
    ],
  })
}

function conversationDocument(): DoctorsConversationDocument {
  return {
    id: 'document-1',
    conversationId: 'conv-1',
    documentName: 'angiography-report.pdf',
    documentType: 'pdf',
    documentSizeInMb: 2,
    documentSizeInBytes: 2_097_152,
    createdAt: '2026-08-16T10:00:00Z',
    updatedAt: null,
    status: 'ready',
    progress: 100,
    errorLabel: null,
  }
}

interface MountViewOptions {
  readonly documents?: DoctorsConversationDocument[]
  readonly messages?: MedaskDoctorsApiMessage[]
}

function apiMessage(params: {
  readonly id: string
  readonly role: 'user' | 'assistant'
  readonly content: string
}): MedaskDoctorsApiMessage {
  return {
    id: params.id,
    conversation_id: 'conv-1',
    role: params.role,
    status: 'completed',
    request_id: `request-${params.id}`,
    content: params.content,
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
interface MountedView {
  readonly wrapper: ReturnType<typeof mount>
  readonly store: ReturnType<typeof useMedaskDoctorsChatStore>
  readonly stream: ReturnType<typeof createScriptedChatStream>
  readonly recording: ReturnType<typeof stubChatStreamFetch>
}
async function mountView(params: MountViewOptions = {}): Promise<MountedView> {
  const store: ReturnType<typeof useMedaskDoctorsChatStore> =
    useMedaskDoctorsChatStore()
  chatApi.conversations.get = async (
    id: string,
  ): Promise<MedaskDoctorsApiConversation> =>
    conversationFixture({ conversationId: id, title: null })
  chatApi.conversations.listMessages = async (): Promise<
    MedaskDoctorsApiMessage[]
  > => params.messages ?? []
  chatApi.conversationDocuments.list = async (): Promise<
    {
      id: string
      conversation_id: string
      document_name: string
      document_type: string
      document_size_in_mb: number | null
      document_size_in_bytes: number | null
      created_at: string
      updated_at: string | null
    }[]
  > =>
    (params.documents ?? []).map(
      (
        document: DoctorsConversationDocument,
      ): {
        id: string
        conversation_id: string
        document_name: string
        document_type: string
        document_size_in_mb: number | null
        document_size_in_bytes: number | null
        created_at: string
        updated_at: string | null
      } => ({
        id: document.id,
        conversation_id: document.conversationId,
        document_name: document.documentName,
        document_type: document.documentType,
        document_size_in_mb: document.documentSizeInMb,
        document_size_in_bytes: document.documentSizeInBytes,
        created_at: document.createdAt,
        updated_at: document.updatedAt,
      }),
    )
  const stream: ReturnType<typeof createScriptedChatStream> =
    createScriptedChatStream()
  const recording: ReturnType<typeof stubChatStreamFetch> = stubChatStreamFetch(
    {
      scriptedChatStreamsByConversationId: new Map([['conv-1', [stream]]]),
    },
  )

  const router: Router = buildRouter()
  const wrapper: ReturnType<typeof mount> = mount(DoctorChatActiveView, {
    props: { conversation_id: 'conv-1' },
    global: {
      plugins: [router],
      stubs: {
        DoctorsSidebarShell: DoctorsSidebarShellStub,
        DoctorsMobileTopBar: { template: '<div><slot /></div>' },
        DoctorsChatTopBar: {
          name: 'DoctorsChatTopBar',
          template: '<div><slot /></div>',
          props: ['canExport'],
          emits: ['back', 'toggleDocuments', 'copy', 'pdf'],
        },
        DoctorsMessageList: true,
        DoctorsStreamingIndicator: true,
      },
    },
  })
  layoutWrappers.push(wrapper)
  await flushPromises()
  return { wrapper, store, stream, recording }
}

describe('DoctorChatActiveView documents panel', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    chatApi = createChatApi()
    createChatTestStore({ api: chatApi })
    copyText.mockClear()
    copyText.mockResolvedValue(true)
    printHtml.mockClear()
  })

  afterEach((): void => {
    layoutWrappers
      .splice(0)
      .forEach((wrapper: VueWrapper): void => wrapper.unmount())
    localStorage.clear()
    document.body.style.overflow = ''
    vi.clearAllMocks()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('loads documents and keeps the panel closed by default when the conversation has documents', async (): Promise<void> => {
    const { store }: Awaited<ReturnType<typeof mountView>> = await mountView({
      documents: [conversationDocument()],
    })

    expect(store.conversationDocuments[0]?.id).toBe('document-1')
    expect(store.isDocumentsPanelOpen).toBe(false)
  })

  it('keeps the panel closed by default when the conversation has no documents', async (): Promise<void> => {
    const { store }: Awaited<ReturnType<typeof mountView>> = await mountView()

    expect(store.isDocumentsPanelOpen).toBe(false)
  })

  it('preserves a manual panel toggle across document loads', async (): Promise<void> => {
    const { wrapper, store }: Awaited<ReturnType<typeof mountView>> =
      await mountView()

    await wrapper
      .findComponent({ name: 'DoctorsChatTopBar' })
      .vm.$emit('toggleDocuments')
    expect(store.isDocumentsPanelOpen).toBe(true)

    await wrapper.find('.doctors-docs-backdrop').trigger('click')
    expect(store.isDocumentsPanelOpen).toBe(false)
  })

  it('reattaches an existing document when the documents panel emits attach', async (): Promise<void> => {
    const { wrapper, store }: Awaited<ReturnType<typeof mountView>> =
      await mountView({
        documents: [conversationDocument()],
      })

    await wrapper
      .findComponent({ name: 'DoctorsDocumentsPanel' })
      .vm.$emit('attach', { conversationDocumentId: 'document-1' })

    expect(store.pendingAttachmentIds).toEqual(['document-1'])
  })

  it.each([1, 2])(
    'retains the attached question for visible retry when allocation %i fails before publication',
    async (failureCall: number): Promise<void> => {
      const { wrapper, store, stream, recording }: MountedView =
        await mountView({
          documents: [conversationDocument()],
        })
      const titleUpdates: string[] = []
      chatApi.conversations.rename = async (options: {
        conversationId: string
        title: string
      }): Promise<MedaskDoctorsApiConversation> => {
        titleUpdates.push(options.title)
        return conversationFixture({
          conversationId: options.conversationId,
          title: options.title,
        })
      }
      await wrapper
        .findComponent({ name: 'DoctorsDocumentsPanel' })
        .vm.$emit('attach', {
          conversationDocumentId: 'document-1',
        })
      const browserCrypto: Crypto = globalThis.crypto
      let allocations: number = 0
      vi.stubGlobal('crypto', {
        getRandomValues(bytes: Uint8Array): Uint8Array {
          allocations += 1
          if (allocations === failureCall)
            throw new Error('Random source unavailable')
          return browserCrypto.getRandomValues(bytes)
        },
        randomUUID: undefined,
      })
      const composer: DOMWrapper<HTMLTextAreaElement> = wrapper.find('textarea')
      await composer.setValue('Review this report')
      await composer.trigger('keydown', { key: 'Enter' })
      await flushPromises()
      expect(recording.requests).toEqual([])
      expect(store.messages).toEqual([])
      expect(store.awaitingAnswerConversationCount).toBe(0)
      expect(
        store.isConversationAcceptingQuestions({ conversationId: 'conv-1' }),
      ).toBe(true)
      expect(store.pendingAttachmentIds).toEqual(['document-1'])
      expect(wrapper.find('.doctors-composer-chip').text()).toContain(
        'angiography-report.pdf',
      )
      expect(composer.element.value).toBe('Review this report')
      expect(useMedaskDoctorsUiStore().toastQueue[0]?.message).toBe(
        'Unable to send question — please try again',
      )
      expect(store.activeConversationTitle).toBeNull()
      expect(titleUpdates).toEqual([])

      await composer.trigger('keydown', { key: 'Enter' })
      await flushPromises()
      expect(recording.requests).toHaveLength(1)
      expect(recording.requests[0]?.body).toMatchObject({
        content: 'Review this report',
        conversation_document_ids: ['document-1'],
      })
      expect(store.messages).toHaveLength(2)
      for (const message of store.messages)
        expect(message.attachedDocumentIds).toEqual(['document-1'])
      expect(store.pendingAttachmentIds).toEqual([])
      expect(composer.element.value).toBe('')
      stream.sendFrame({
        frame:
          'event: control\ndata: {"type":"completed","data":{"response":"Reviewed"}}\n\n',
      })
      stream.end()
      await flushPromises()
      expect(store.awaitingAnswerConversationCount).toBe(0)
    },
  )

  it.each(['newDraft', 'newSelection', 'signOut', 'newRoute'] as const)(
    'does not overwrite %s while an unpublished submit unwinds',
    async (
      change: 'newDraft' | 'newSelection' | 'signOut' | 'newRoute',
    ): Promise<void> => {
      const { wrapper, store, recording }: MountedView = await mountView({
        documents: [conversationDocument()],
      })
      store.attachConversationDocument({
        conversationDocumentId: 'document-1',
      })
      const composer: DOMWrapper<HTMLTextAreaElement> = wrapper.find('textarea')
      vi.stubGlobal('crypto', {
        getRandomValues(): never {
          queueMicrotask((): void => {
            if (change === 'newDraft') void composer.setValue('New question')
            if (change === 'newSelection') {
              store.consumePendingAttachmentIds()
              store.attachConversationDocument({
                conversationDocumentId: 'document-2',
              })
            }
            if (change === 'signOut') {
              store.resetForSignOut()
              store.openChatAccess()
            }
            if (change === 'newRoute')
              void wrapper.setProps({ conversation_id: 'conv-2' })
          })
          throw new Error('Allocation unavailable')
        },
      })
      await composer.setValue('Original question')
      await composer.trigger('keydown', { key: 'Enter' })
      await flushPromises()
      expect(recording.requests).toEqual([])
      expect(store.messages).toEqual([])
      expect(store.awaitingAnswerConversationCount).toBe(0)
      if (change === 'newDraft')
        expect(composer.element.value).toBe('New question')
      if (change === 'newSelection')
        expect(store.pendingAttachmentIds).toEqual(['document-2'])
      if (change === 'signOut' || change === 'newRoute') {
        expect(composer.element.value).toBe('')
        expect(useMedaskDoctorsUiStore().toastQueue).toEqual([])
        expect(store.pendingAttachmentIds).toEqual(
          change === 'signOut' ? [] : ['document-1'],
        )
      }
    },
  )

  it('consumes attachments once for a published turn even when the stream fails', async (): Promise<void> => {
    const { wrapper, store, stream, recording }: MountedView = await mountView({
      documents: [conversationDocument()],
    })
    store.attachConversationDocument({ conversationDocumentId: 'document-1' })
    const composer: DOMWrapper<HTMLTextAreaElement> = wrapper.find('textarea')
    await composer.setValue('Published question')
    await composer.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    stream.sendFrame({
      frame:
        'event: control\ndata: {"type":"error","message":"Request failed"}\n\n',
    })
    stream.end()
    await flushPromises()
    expect(recording.requests).toHaveLength(1)
    expect(store.messages[1]?.status).toBe('failed')
    expect(store.pendingAttachmentIds).toEqual([])
    expect(composer.element.value).toBe('')
    expect(useMedaskDoctorsUiStore().toastQueue).toEqual([])
    expect(store.awaitingAnswerConversationCount).toBe(0)
  })

  it('submits from the real composer through turn completion when HTTP has no randomUUID', async (): Promise<void> => {
    const browserCrypto: Crypto = globalThis.crypto
    vi.stubGlobal('crypto', {
      getRandomValues: browserCrypto.getRandomValues.bind(browserCrypto),
      randomUUID: undefined,
    })
    expect(typeof crypto.randomUUID).toBe('undefined')
    const { wrapper, store, stream, recording }: MountedView = await mountView()
    const composer: DOMWrapper<HTMLTextAreaElement> = wrapper.find('textarea')
    await composer.setValue('HTTP question')
    await composer.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(recording.requests).toHaveLength(1)
    expect(recording.requests[0]).toMatchObject({
      conversationId: 'conv-1',
      body: {
        content: 'HTTP question',
        agent_speed_mode: 'instant',
        conversation_document_ids: [],
      },
    })
    expect(
      store.messages.map(
        (message: ReadonlyDoctorsMessage): string => message.role,
      ),
    ).toEqual(['user', 'assistant'])
    expect(store.messages[0]?.id).toMatch(/^user-/)
    expect(store.messages[1]?.id).toMatch(/^assistant-/)
    expect(
      new Set(
        store.messages.map(
          (message: ReadonlyDoctorsMessage): string => message.id,
        ),
      ).size,
    ).toBe(2)
    expect(store.awaitingAnswerConversationCount).toBe(1)
    stream.sendFrame({
      frame:
        'event: control\ndata: {"type":"completed","data":{"response":"HTTP answer"}}\n\n',
    })
    stream.end()
    await flushPromises()
    expect(store.messages[1]).toMatchObject({
      content: 'HTTP answer',
      status: 'completed',
    })
    expect(store.awaitingAnswerConversationCount).toBe(0)
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'conv-1' }),
    ).toBe(true)
    const nextStream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const nextRecording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([
          ['conv-1', [nextStream]],
        ]),
      })
    await composer.setValue('Next HTTP question')
    await composer.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(nextRecording.requests).toHaveLength(1)
    nextStream.end()
    await flushPromises()
    expect(store.awaitingAnswerConversationCount).toBe(0)
    expect(
      new Set(
        store.messages.map(
          (message: ReadonlyDoctorsMessage): string => message.id,
        ),
      ).size,
    ).toBe(4)
  })

  it('covers the upload-library-attach-send-SSE-chip-delete lifecycle at the component boundary', async (): Promise<void> => {
    const {
      wrapper,
      store,
      stream,
      recording,
    }: Awaited<ReturnType<typeof mountView>> = await mountView({
      documents: [conversationDocument()],
    })

    await wrapper
      .findComponent({ name: 'DoctorsDocumentsPanel' })
      .vm.$emit('attach', { conversationDocumentId: 'document-1' })
    await wrapper.findComponent({ name: 'DoctorsComposer' }).vm.$emit('send', {
      question: 'Interpret this angiogram.',
    })
    await flushPromises()

    expect(store.conversationDocuments).toHaveLength(1)
    expect(store.messages[0]).toMatchObject({
      role: 'user',
      content: 'Interpret this angiogram.',
      attachedDocumentIds: ['document-1'],
    })
    expect(recording.requests[0]?.body).toMatchObject({
      content: 'Interpret this angiogram.',
      conversation_document_ids: ['document-1'],
    })

    stream.sendFrame({
      frame:
        'event: status\ndata: {"type":"status","status":"reading_attached_documents"}\n\nevent: control\ndata: {"type":"completed","data":{"response":"The report supports coronary disease."}}\n\n',
    })
    stream.end()
    await flushPromises()
    expect(store.statusMessages).toContain('Reading attached documents…')
    expect(
      store.documentsFor({
        conversationDocumentIds: store.messages[0]?.attachedDocumentIds ?? [],
      }),
    ).toEqual([conversationDocument()])
    expect(
      store.documentsFor({
        conversationDocumentIds: store.messages[1]?.attachedDocumentIds ?? [],
      }),
    ).toEqual([conversationDocument()])

    await store.removeConversationDocument({
      conversationId: 'conv-1',
      conversationDocumentId: 'document-1',
    })
    expect(store.conversationDocuments).toEqual([])
  })

  it('backfills the sidebar title from the first question on an upload-created conversation', async (): Promise<void> => {
    // Upload-first: the conversation was created with an empty title (sidebar
    // showed "New conversation"). Sending the first question must rename it so
    // the sidebar names the chat — this is the naming regression from the
    // attach-first flow.
    const { wrapper, store, recording }: Awaited<ReturnType<typeof mountView>> =
      await mountView()

    await wrapper.findComponent({ name: 'DoctorsComposer' }).vm.$emit('send', {
      question: 'Interpret this report.',
    })
    await flushPromises()

    expect(store.activeConversationTitle).toBe('Interpret this report.')
    expect(recording.requests).toHaveLength(1)
  })

  it('copies the selected response and shows a success toast without Sources UI', async (): Promise<void> => {
    const { wrapper, store }: Awaited<ReturnType<typeof mountView>> =
      await mountView()
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()

    await wrapper
      .findComponent({ name: 'DoctorsMessageList' })
      .vm.$emit('copy', {
        text: '**Selected** response',
      })
    await flushPromises()

    expect(copyText).toHaveBeenCalledWith('**Selected** response')
    expect(uiStore.toastQueue[uiStore.toastQueue.length - 1]?.message).toBe(
      'Response copied to clipboard',
    )
    expect(
      wrapper.findComponent({ name: 'DoctorsSourceDrawer' }).exists(),
    ).toBe(false)
    expect(wrapper.text()).not.toContain('View citations')
    expect(wrapper.find('.doctors-chat-action-chip').exists()).toBe(false)
    expect(wrapper.find('.doctors-chat-action-icon').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Copy answer"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Copy question"]').exists()).toBe(false)
    expect(store.isDocumentsPanelOpen).toBe(false)
  })

  it('shows a failure toast when response copying fails', async (): Promise<void> => {
    const { wrapper }: Awaited<ReturnType<typeof mountView>> = await mountView()
    copyText.mockResolvedValue(false)
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()

    await wrapper
      .findComponent({ name: 'DoctorsMessageList' })
      .vm.$emit('copy', { text: 'Response' })
    await flushPromises()

    expect(uiStore.toastQueue[uiStore.toastQueue.length - 1]?.message).toBe(
      'Unable to copy response',
    )
  })

  it('copies the entire conversation from the top bar copy button', async (): Promise<void> => {
    const { wrapper }: Awaited<ReturnType<typeof mountView>> = await mountView({
      messages: [
        apiMessage({ id: 'm1', role: 'user', content: 'What is the dose?' }),
        apiMessage({ id: 'm2', role: 'assistant', content: '**5 mg** daily' }),
      ],
    })
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()
    const topBar = wrapper.findComponent({ name: 'DoctorsChatTopBar' })
    expect(topBar.props('canExport')).toBe(true)

    await topBar.vm.$emit('copy')
    await flushPromises()

    expect(copyText).toHaveBeenCalledWith(
      'Conversation\n\nDoctor:\nWhat is the dose?\n\nMedAsk:\n**5 mg** daily\n',
    )
    expect(uiStore.toastQueue[uiStore.toastQueue.length - 1]?.message).toBe(
      'Conversation copied to clipboard',
    )
  })

  it('shows a failure toast when copying the conversation fails', async (): Promise<void> => {
    const { wrapper }: Awaited<ReturnType<typeof mountView>> = await mountView({
      messages: [apiMessage({ id: 'm1', role: 'user', content: 'Hi' })],
    })
    copyText.mockResolvedValue(false)
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()

    await wrapper.findComponent({ name: 'DoctorsChatTopBar' }).vm.$emit('copy')
    await flushPromises()

    expect(uiStore.toastQueue[uiStore.toastQueue.length - 1]?.message).toBe(
      'Unable to copy conversation',
    )
  })

  it('prints the entire conversation as a PDF document', async (): Promise<void> => {
    const { wrapper }: Awaited<ReturnType<typeof mountView>> = await mountView({
      messages: [
        apiMessage({ id: 'm1', role: 'user', content: 'What is the dose?' }),
        apiMessage({ id: 'm2', role: 'assistant', content: '**5 mg** daily' }),
      ],
    })

    await wrapper.findComponent({ name: 'DoctorsChatTopBar' }).vm.$emit('pdf')

    expect(printHtml).toHaveBeenCalledTimes(1)
    const html: string = printHtml.mock.calls[0]?.[0].html ?? ''
    expect(html).toContain('What is the dose?')
    expect(html).toContain('<strong>5 mg</strong>')
  })

  it('disables export and does not print when the conversation is empty', async (): Promise<void> => {
    const { wrapper }: Awaited<ReturnType<typeof mountView>> = await mountView()
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()
    const topBar = wrapper.findComponent({ name: 'DoctorsChatTopBar' })
    expect(topBar.props('canExport')).toBe(false)

    await topBar.vm.$emit('pdf')
    await topBar.vm.$emit('copy')
    await flushPromises()

    expect(printHtml).not.toHaveBeenCalled()
    expect(copyText).not.toHaveBeenCalled()
    expect(uiStore.toastQueue[uiStore.toastQueue.length - 1]?.message).toBe(
      'Nothing to export yet',
    )
  })

  it('auto-submits a clicked follow-up question as the next turn', async (): Promise<void> => {
    // The clickable "What You Might Want to Ask Next" prompts must send
    // without the doctor retyping — the question text becomes the user
    // message verbatim and the stream starts in the same gesture.
    const { wrapper, store, recording }: Awaited<ReturnType<typeof mountView>> =
      await mountView()

    await wrapper
      .findComponent({ name: 'DoctorsMessageList' })
      .vm.$emit('ask', {
        question: 'What is the semaglutide dose in stage 4 CKD?',
      })
    await flushPromises()

    expect(recording.requests[0]?.body).toMatchObject({
      content: 'What is the semaglutide dose in stage 4 CKD?',
      agent_speed_mode: store.agentSpeedMode,
      conversation_document_ids: [],
    })
  })

  it('ignores a follow-up click while a turn is still streaming', async (): Promise<void> => {
    // Two concurrent streams on one conversation would interleave deltas
    // into the same assistant placeholder.
    const { wrapper, store, recording }: Awaited<ReturnType<typeof mountView>> =
      await mountView()
    void store.askQuestion({ conversationId: 'conv-1', question: 'first' })
    await flushPromises()

    await wrapper
      .findComponent({ name: 'DoctorsMessageList' })
      .vm.$emit('ask', {
        question: 'What is the semaglutide dose in stage 4 CKD?',
      })
    await flushPromises()

    expect(recording.requests).toHaveLength(1)
    expect(recording.requests[0]?.signal.aborted).toBe(false)
  })

  it('uploads files dropped on the documents panel when HTTP has no randomUUID', async (): Promise<void> => {
    const browserCrypto: Crypto = globalThis.crypto
    vi.stubGlobal('crypto', {
      getRandomValues: browserCrypto.getRandomValues.bind(browserCrypto),
      randomUUID: undefined,
    })
    // The active view previously did NOT listen to the panel's upload-files
    // emit, so a right-hand-sidebar drop never reached the store at all.
    const { wrapper }: Awaited<ReturnType<typeof mountView>> = await mountView()
    let uploadedName: string | undefined
    chatApi.conversationDocuments.upload = async (options: {
      conversationId: string
      file: File
      onProgress?: (percent: number) => void
    }): Promise<never> => {
      uploadedName = options.file.name
      throw new Error('upload test')
    }
    const file: File = new File([new Uint8Array(8)], 'report.pdf', {
      type: 'application/pdf',
    })

    await wrapper
      .findComponent({ name: 'DoctorsDocumentsPanel' })
      .vm.$emit('uploadFiles', { files: [file] })
    await flushPromises()

    expect(uploadedName).toBe('report.pdf')
  })

  it('loads the new conversation without cancelling the previous answer', async (): Promise<void> => {
    const { wrapper, store, recording }: Awaited<ReturnType<typeof mountView>> =
      await mountView()
    void store.askQuestion({ conversationId: 'conv-1', question: 'first' })
    await flushPromises()
    await wrapper.setProps({ conversation_id: 'conv-2' })
    await flushPromises()
    expect(store.activeConversationId).toBe('conv-2')
    expect(
      store.isConversationAcceptingQuestions({ conversationId: 'conv-2' }),
    ).toBe(true)
    expect(recording.requests[0]?.signal.aborted).toBe(false)
  })

  it('attaches a just-finished upload to the first question instead of streaming an empty id list', async (): Promise<void> => {
    // The attach-first race from the first coding session: the upload
    // completes a beat AFTER the submit begins, so a bare
    // consumePendingAttachmentIds would ship conversation_document_ids: [] and
    // the LLM would answer without ever seeing the document.
    let resolveUpload!: (value: MedaskDoctorsApiConversationDocument) => void
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockImplementation(
      (): Promise<MedaskDoctorsApiConversationDocument> =>
        new Promise(
          (
            resolve: (value: MedaskDoctorsApiConversationDocument) => void,
          ): void => {
            resolveUpload = resolve
          },
        ),
    )
    const { wrapper, store, recording }: Awaited<ReturnType<typeof mountView>> =
      await mountView()
    void store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: new File([new Uint8Array(8)], 'report.pdf', {
        type: 'application/pdf',
      }),
      attachToComposer: true,
    })
    expect(store.hasUploadsInFlight).toBe(true)

    const send: Promise<void> = wrapper
      .findComponent({ name: 'DoctorsComposer' })
      .vm.$emit('send', {
        question: 'Check these numbers.',
      }) as unknown as Promise<void>
    resolveUpload({
      id: 'doc-late',
      conversation_id: 'conv-1',
      document_name: 'report.pdf',
      document_type: 'pdf',
      document_size_in_mb: 1,
      document_size_in_bytes: 8,
      created_at: '2026-08-16T10:01:00Z',
      updated_at: null,
    })
    await send
    await flushPromises()

    expect(recording.requests[0]?.body).toMatchObject({
      content: 'Check these numbers.',
      conversation_document_ids: ['doc-late'],
    })
  })
  it('stops an active-panel batch before its next file after sign-out', async (): Promise<void> => {
    const { wrapper, store }: Awaited<ReturnType<typeof mountView>> =
      await mountView()
    let finish!: () => void
    let uploads: number = 0
    chatApi.conversationDocuments.upload = async (): Promise<never> => {
      uploads += 1
      await new Promise<void>(
        (resolve: (value: void | PromiseLike<void>) => void): void => {
          finish = resolve
        },
      )
      throw new Error('old upload')
    }
    wrapper
      .findComponent({ name: 'DoctorsDocumentsPanel' })
      .vm.$emit('uploadFiles', {
        files: [new File(['a'], 'first.pdf'), new File(['b'], 'second.pdf')],
      })
    await flushPromises()
    store.resetForSignOut()
    store.openChatAccess()
    finish()
    await flushPromises()
    expect(uploads).toBe(1)
    expect(store.conversationDocuments).toEqual([])
  })
  it('opts into bounded shell without moving composer into messages', async (): Promise<void> => {
    const { wrapper }: Awaited<ReturnType<typeof mountView>> = await mountView()
    expect(
      wrapper.getComponent(DoctorsSidebarShellStub).props('viewportBounded'),
    ).toBe(true)
    const body: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get(
      '.doctors-chat-active-body',
    )
    expect(body.attributes()).toMatchObject({
      tabindex: '0',
      role: 'region',
      'aria-label': 'Conversation messages',
    })
    expect(body.findComponent({ name: 'DoctorsMessageList' }).exists()).toBe(
      true,
    )
    expect(
      body.findComponent({ name: 'DoctorsStreamingIndicator' }).exists(),
    ).toBe(true)
    expect(body.findComponent({ name: 'DoctorsComposer' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'DoctorsComposer' }).exists()).toBe(
      true,
    )
  })
})
