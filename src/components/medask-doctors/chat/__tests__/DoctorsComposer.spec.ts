import type { Mock } from 'vitest'
import type { AskQuestionResult } from '@/types/medaskDoctors'
import type { DOMWrapper } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
const boundedLayoutSource: string = readFileSync(
  `${process.cwd()}/src/assets/css/main.scss`,
  'utf8',
)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import {
  createChatApi,
  createChatTestStore,
  seedLoadedConversation,
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
let chatApi: MedaskDoctorsChatApi
import DoctorsComposer from '@/components/medask-doctors/chat/DoctorsComposer.vue'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import type { MedaskDoctorsApiConversationDocument } from '@/types/medaskDoctors'

vi.mock(
  '@/components/medask-doctors/shared/DoctorsIcon.vue',
  (): { default: { template: string } } => ({
    default: { template: '<span />' },
  }),
)

const flagsState: { composerAttachments: boolean } = vi.hoisted(
  (): { composerAttachments: boolean } => ({
    composerAttachments: true,
  }),
)

vi.mock(
  '@/lib/medaskDoctorsFlags',
  (): {
    MEDASK_DOCTORS_FLAGS: { composerAttachments: boolean }
    MEDASK_API_BASE_URL: string
  } => ({
    MEDASK_DOCTORS_FLAGS: flagsState,
    MEDASK_API_BASE_URL: '/md',
  }),
)

describe('DoctorsComposer', (): void => {
  beforeEach(async (): Promise<void> => {
    localStorage.clear()
    flagsState.composerAttachments = true
    const api: ReturnType<typeof createChatApi> = createChatApi()
    chatApi = api
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'conv-1' })
    await seedLoadedConversation({
      api,
      store,
      conversationId: 'layout-conversation-1',
    })
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('A36 disables Send while the conversation awaits an answer', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    stubChatStreamFetch({
      scriptedChatStreamsByConversationId: new Map([['conv-1', [stream]]]),
    })
    const asking: Promise<AskQuestionResult> = store.askQuestion({
      conversationId: 'conv-1',
      question: 'first',
    })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    await wrapper.get('textarea').setValue('second')
    expect(
      wrapper.get('.doctors-composer-send').attributes('disabled'),
    ).toBeDefined()
    await wrapper.get('.doctors-composer-send').trigger('click')
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toBeUndefined()
    stream.end()
    await asking
    await wrapper.vm.$nextTick()
    expect(
      wrapper.get('.doctors-composer-send').attributes('disabled'),
    ).toBeUndefined()
    wrapper.unmount()
    vi.unstubAllGlobals()
  })
  it('A37 disables Send until the conversation history has loaded', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.selectConversation({ conversationId: 'unknown' })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'unknown' },
    })
    await wrapper.get('textarea').setValue('Q')
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(
      wrapper.get('.doctors-composer-send').attributes('disabled'),
    ).toBeDefined()
    expect(wrapper.emitted('send')).toBeUndefined()
    wrapper.unmount()
  })
  it('A39 never gates the New chat composer on a transcript', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: '' },
    })
    await wrapper.get('textarea').setValue('Q')
    await wrapper.get('.doctors-composer-send').trigger('click')
    expect(wrapper.emitted('send')?.[0]).toEqual([{ question: 'Q' }])
    wrapper.unmount()
  })
  it('renders the mode chip with the current speed mode label', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.setAgentSpeedMode('instant')

    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    const chip: DOMWrapper<Element> = wrapper.find('.doctors-mode-chip')
    expect(chip.exists()).toBe(true)
    expect(chip.text()).toContain('Instant')
  })

  it('opens the mode dropdown when the chip is clicked', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    expect(wrapper.find('.doctors-mode-menu').exists()).toBe(false)

    await wrapper.find('.doctors-mode-chip').trigger('click')

    expect(wrapper.find('.doctors-mode-menu').exists()).toBe(true)
  })

  it('closes the dropdown and updates the store when a mode option is selected', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.setAgentSpeedMode('instant')

    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-mode-chip').trigger('click')
    expect(wrapper.find('.doctors-mode-menu').exists()).toBe(true)

    const menuItems: DOMWrapper<Element>[] = wrapper.findAll(
      '.doctors-mode-menu-item',
    )
    const professionalItem: DOMWrapper<Element> | undefined = menuItems.find(
      (item: DOMWrapper<Element>): boolean =>
        item.text().includes('Professional'),
    )
    expect(professionalItem).toBeDefined()

    await professionalItem!.trigger('click')

    expect(wrapper.find('.doctors-mode-menu').exists()).toBe(false)
    expect(store.agentSpeedMode).toBe('professional')
  })

  it('reflects the active mode item as selected in the dropdown', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.setAgentSpeedMode('thinking')

    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-mode-chip').trigger('click')

    const activeItems: DOMWrapper<Element>[] = wrapper.findAll(
      '.doctors-mode-menu-item--active',
    )
    expect(activeItems).toHaveLength(1)
    expect(activeItems[0]!.text()).toContain('Thinking')
  })

  it('emits send with the trimmed draft when submitted', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper
      .find('.doctors-composer-input')
      .setValue('  What is metformin?  ')
    await wrapper.find('.doctors-composer-send').trigger('click')

    const emitted:
      [{ question: string; conversationDocumentIds: string[] }][] | undefined =
      wrapper.emitted<
        [{ question: string; conversationDocumentIds: string[] }]
      >('send')
    expect(emitted).toBeDefined()
    expect(emitted![0]![0]).toEqual({
      question: 'What is metformin?',
    })
  })

  it('does not emit send when the draft is empty', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-composer-send').trigger('click')

    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('disables the send button when the draft is empty', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    const sendBtn: DOMWrapper<Element> = wrapper.find('.doctors-composer-send')
    expect(sendBtn.attributes('disabled')).toBeDefined()
  })

  it('disables the mode chip when the disabled prop is true', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1', disabled: true },
    })

    expect(
      wrapper.find('.doctors-mode-chip').attributes('disabled'),
    ).toBeDefined()
  })
})

describe('DoctorsComposer attachments', (): void => {
  beforeEach(async (): Promise<void> => {
    localStorage.clear()
    flagsState.composerAttachments = true
    const api: ReturnType<typeof createChatApi> = createChatApi()
    chatApi = api
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'conv-1' })
    await seedLoadedConversation({
      api,
      store,
      conversationId: 'layout-conversation-1',
    })
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  interface BuildFileOptions {
    readonly name: string
    readonly size?: number
  }
  /** Build a synthetic PDF; default size is 1024 bytes. */
  function buildFile({ name, size = 1024 }: BuildFileOptions): File {
    return new File([new Uint8Array(size)], name, { type: 'application/pdf' })
  }

  it('adds a pending attachment when a supported file is dropped on the composer', async (): Promise<void> => {
    const uploadSpy: Mock<() => Promise<never>> =
      (chatApi.conversationDocuments.upload = vi.fn(
        async (): Promise<never> => {
          throw new Error('upload fixture')
        },
      ))
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const file: File = buildFile({ name: 'report.pdf' })

    await wrapper
      .find('.doctors-composer-shell')
      .trigger('drop', { dataTransfer: { files: [file] } })
    await wrapper.vm.$nextTick()

    expect(uploadSpy).toHaveBeenCalledWith({
      conversationId: 'conv-1',
      file,
      onProgress: expect.any(Function),
    })
  })

  it('emits files instead of uploading when the empty route receives a supported drop', async (): Promise<void> => {
    const uploadSpy: Mock<() => Promise<never>> =
      (chatApi.conversationDocuments.upload = vi.fn(
        async (): Promise<never> => {
          throw new Error('unexpected upload')
        },
      ))
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: '' },
    })
    const file: File = buildFile({ name: 'report.pdf' })

    await wrapper
      .find('.doctors-composer-shell')
      .trigger('drop', { dataTransfer: { files: [file] } })

    expect(wrapper.emitted('uploadFiles')).toEqual([[{ files: [file] }]])
    expect(uploadSpy).not.toHaveBeenCalled()
  })

  it('shows a toast and does not upload when the dropped extension is unsupported', async (): Promise<void> => {
    const uploadSpy: Mock<() => Promise<never>> =
      (chatApi.conversationDocuments.upload = vi.fn(
        async (): Promise<never> => {
          throw new Error('unexpected upload')
        },
      ))
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-composer-shell').trigger('drop', {
      dataTransfer: { files: [buildFile({ name: 'book.xlsx' })] },
    })

    expect(uploadSpy).not.toHaveBeenCalled()
    const { useMedaskDoctorsUiStore } = await import('@/stores/medaskDoctorsUi')
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()
    expect(
      uiStore.toastQueue.some(
        (toast: { id: number; message: string }): boolean =>
          toast.message === 'Unsupported file type',
      ),
    ).toBe(true)
  })

  it('shows a toast and does not upload when the dropped file exceeds 50 MB', async (): Promise<void> => {
    const uploadSpy: Mock<() => Promise<never>> =
      (chatApi.conversationDocuments.upload = vi.fn(
        async (): Promise<never> => {
          throw new Error('unexpected upload')
        },
      ))
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const oversized: File = buildFile({ name: 'big.pdf' })
    Object.defineProperty(oversized, 'size', { value: 51 * 1024 * 1024 })

    await wrapper
      .find('.doctors-composer-shell')
      .trigger('drop', { dataTransfer: { files: [oversized] } })

    expect(uploadSpy).not.toHaveBeenCalled()
    const { useMedaskDoctorsUiStore } = await import('@/stores/medaskDoctorsUi')
    const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
      useMedaskDoctorsUiStore()
    expect(
      uiStore.toastQueue.some(
        (toast: { id: number; message: string }): boolean =>
          toast.message === 'File exceeds the 50 MB limit',
      ),
    ).toBe(true)
  })

  it('emits only the question and leaves pending attachments to the store', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.attachConversationDocument({ conversationDocumentId: 'doc-9' })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-composer-input').setValue('What is the dose?')
    await wrapper.find('.doctors-composer-send').trigger('click')

    expect(wrapper.emitted('send')?.[0]?.[0]).toEqual({
      question: 'What is the dose?',
    })
  })

  it('emits only the question when nothing is attached', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-composer-input').setValue('Plain question')
    await wrapper.find('.doctors-composer-send').trigger('click')

    expect(wrapper.emitted('send')?.[0]?.[0]).toEqual({
      question: 'Plain question',
    })
  })

  it('leaves pendingAttachmentIds after send', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.attachConversationDocument({ conversationDocumentId: 'doc-9' })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-composer-input').setValue('What is the dose?')
    await wrapper.find('.doctors-composer-send').trigger('click')

    expect(store.pendingAttachmentIds).toEqual(['doc-9'])
  })

  it('applies is-dragover to the shell on dragenter and clears it on dragleave', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const shell: DOMWrapper<Element> = wrapper.find('.doctors-composer-shell')

    await shell.trigger('dragenter')
    expect(shell.classes()).toContain('is-dragover')

    await shell.trigger('dragleave')
    expect(shell.classes()).not.toContain('is-dragover')
  })

  it('uploads with attachToComposer true from the paperclip picker', async (): Promise<void> => {
    const uploadSpy: Mock<() => Promise<never>> =
      (chatApi.conversationDocuments.upload = vi.fn(
        async (): Promise<never> => {
          throw new Error('upload fixture')
        },
      ))
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const file: File = buildFile({ name: 'picked.pdf' })
    const input: DOMWrapper<Element> = wrapper.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', {
      value: [file],
      configurable: true,
    })

    await input.trigger('change')
    await wrapper.vm.$nextTick()

    expect(uploadSpy).toHaveBeenCalledWith({
      conversationId: 'conv-1',
      file,
      onProgress: expect.any(Function),
    })
  })

  it('renders one chip per pending attachment with its document name', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.conversationDocuments.push({
      id: 'doc-1',
      conversationId: 'conv-1',
      documentName: 'discharge summary.pdf',
      documentType: 'pdf',
      documentSizeInMb: 1,
      documentSizeInBytes: 1024,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      status: 'ready',
      progress: 100,
      errorLabel: null,
    })
    store.attachConversationDocument({ conversationDocumentId: 'doc-1' })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    await wrapper.vm.$nextTick()

    const chips: DOMWrapper<Element>[] = wrapper.findAll(
      '.doctors-composer-chip',
    )
    expect(chips).toHaveLength(1)
    expect(chips[0]?.text()).toContain('discharge summary.pdf')
  })

  it('disables the send button and shows the wait hint while an upload is in flight', async (): Promise<void> => {
    // The first coding session proved the inverse ships an empty
    // conversation_document_ids list to the stream endpoint — the question
    // reaches the LLM without the document. The composer gates send on the
    // store's hasUploadsInFlight until every upload settles.
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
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
    void store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile({ name: 'uploading.pdf' }),
      attachToComposer: true,
    })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-composer-input').setValue('A question')
    await wrapper.vm.$nextTick()

    expect(
      wrapper.find('.doctors-composer-send').attributes('disabled'),
    ).toBeDefined()
    expect(wrapper.find('.doctors-composer-upload-wait').exists()).toBe(true)
    expect(wrapper.find('.doctors-composer-send-spinner').exists()).toBe(true)

    resolveUpload({
      id: 'doc-1',
      conversation_id: 'conv-1',
      document_name: 'uploading.pdf',
      document_type: 'pdf',
      document_size_in_mb: 1,
      document_size_in_bytes: 1024,
      created_at: '2026-08-16T10:00:00Z',
      updated_at: null,
    })
    await store.waitForDocumentUploads()
    await wrapper.vm.$nextTick()

    expect(
      wrapper.find('.doctors-composer-send').attributes('disabled'),
    ).toBeUndefined()
    expect(wrapper.find('.doctors-composer-upload-wait').exists()).toBe(false)
  })

  it('does not emit send from Enter while an upload is in flight', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockImplementation(
      (): Promise<MedaskDoctorsApiConversationDocument> =>
        new Promise((): void => undefined),
    )
    void store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile({ name: 'uploading.pdf' }),
      attachToComposer: true,
    })
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    await wrapper.find('.doctors-composer-input').setValue('A question')
    await wrapper.find('.doctors-composer-input').trigger('keydown.enter.exact')

    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('hides the paperclip button when the composerAttachments flag is false', (): void => {
    flagsState.composerAttachments = false
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })

    expect(wrapper.find('.doctors-composer-attach').exists()).toBe(false)
  })
})

describe('DoctorsComposer speed modes', (): void => {
  beforeEach(async (): Promise<void> => {
    localStorage.clear()
    const api: ReturnType<typeof createChatApi> = createChatApi()
    chatApi = api
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'conv-1' })
    await seedLoadedConversation({
      api,
      store,
      conversationId: 'layout-conversation-1',
    })
  })

  it('offers every speed mode including fast and researcher', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    await wrapper.get('.doctors-mode-chip').trigger('click')

    const labels: string[] = wrapper
      .findAll('.doctors-mode-menu-item-label')
      .map((node: DOMWrapper<Element>): string => node.text())

    expect(labels).toEqual([
      'Fast',
      'Instant',
      'Thinking',
      'Professional',
      'Researcher',
    ])
    wrapper.unmount()
  })

  it('selects researcher mode on the store', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.setAgentSpeedMode('researcher')
    expect(store.agentSpeedMode).toBe('researcher')
    wrapper.unmount()
  })

  it('selects fast mode on the store', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.setAgentSpeedMode('fast')
    expect(store.agentSpeedMode).toBe('fast')
    wrapper.unmount()
  })
})

describe('DoctorsComposer auto-growing input', (): void => {
  beforeEach(async (): Promise<void> => {
    localStorage.clear()
    const api: ReturnType<typeof createChatApi> = createChatApi()
    chatApi = api
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    await seedLoadedConversation({ api, store, conversationId: 'conv-1' })
    await seedLoadedConversation({
      api,
      store,
      conversationId: 'layout-conversation-1',
    })
  })

  /** Give jsdom a scrollHeight, which it otherwise always reports as 0. */
  interface ScrollHeightOptions {
    readonly element: HTMLTextAreaElement
    readonly value: number
  }
  function stubScrollHeight({ element, value }: ScrollHeightOptions): void {
    Object.defineProperty(element, 'scrollHeight', {
      configurable: true,
      get: (): number => value,
    })
  }

  it('caps the visible input at 15 lines before scrolling', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const element: HTMLTextAreaElement = wrapper.get('textarea')
      .element as HTMLTextAreaElement

    // line-height is 1.5, so one line box is 1.5em: 15 lines = 22.5em.
    expect(element.style.maxHeight).toBe('22.5em')
    wrapper.unmount()
  })

  it('starts at a single row', (): void => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    expect(wrapper.get('textarea').attributes('rows')).toBe('1')
    wrapper.unmount()
  })

  it('grows to fit the content as the doctor types', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const textarea: Omit<
      DOMWrapper<HTMLTextAreaElement>,
      'exists'
    > = wrapper.get('textarea')
    const element: HTMLTextAreaElement = textarea.element as HTMLTextAreaElement

    stubScrollHeight({ element, value: 180 })
    await textarea.setValue('a question that wraps over several lines')

    expect(element.style.height).toBe('180px')
    wrapper.unmount()
  })

  it('shrinks back when the draft is cleared', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'conv-1' },
    })
    const textarea: Omit<
      DOMWrapper<HTMLTextAreaElement>,
      'exists'
    > = wrapper.get('textarea')
    const element: HTMLTextAreaElement = textarea.element as HTMLTextAreaElement

    stubScrollHeight({ element, value: 180 })
    await textarea.setValue('a long draft')
    expect(element.style.height).toBe('180px')

    stubScrollHeight({ element, value: 24 })
    await textarea.setValue('')

    expect(element.style.height).toBe('24px')
    wrapper.unmount()
  })
  it('labels clinical input and retains capped growth when draft changes', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(DoctorsComposer, {
      props: { conversationId: 'layout-conversation-1' },
    })
    try {
      const textarea: Omit<
        DOMWrapper<HTMLTextAreaElement>,
        'exists'
      > = wrapper.get('textarea')
      const element: HTMLTextAreaElement =
        textarea.element as HTMLTextAreaElement
      stubScrollHeight({ element, value: 800 })
      await textarea.setValue(
        Array.from(
          { length: 20 },
          (_value: unknown, index: number): string =>
            `Layout-only line ${index}`,
        ).join('\n'),
      )
      expect(textarea.attributes('aria-label')).toBe('Clinical question')
      expect(element.style.maxHeight).toBe('22.5em')
      expect(element.style.height).toBe('800px')
      stubScrollHeight({ element, value: 24 })
      await wrapper.get('.doctors-composer-send').trigger('click')
      expect(wrapper.emitted('send')).toHaveLength(1)
      expect(element.value).toBe('')
      expect(element.style.height).toBe('24px')
    } finally {
      wrapper.unmount()
    }
  })
  it('qualifies the bounded in-flow menu above scoped default specificity', (): void => {
    // Static cascade guard only; compiled browser checks verify computed position.
    expect(boundedLayoutSource).toContain(
      '.doctors-mode-picker .doctors-mode-menu {',
    )
  })
})
