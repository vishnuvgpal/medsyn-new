import {
  createChatApi,
  createChatTestStore,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import type { MedaskDoctorsApiConversationDocument } from '@/types/medaskDoctors'
let chatApi: MedaskDoctorsChatApi
import type { DOMWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

import DoctorsDocumentsPanel from '@/components/medask-doctors/chat/DoctorsDocumentsPanel.vue'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { readonly } from 'vue'
import type { DoctorsCitation } from '@/types/medaskDoctors'
import type { DoctorsConversationDocument } from '@/types/medaskDoctors'

vi.mock(
  '@/components/medask-doctors/shared/DoctorsIcon.vue',
  (): { default: { template: string } } => ({
    default: { template: '<span />' },
  }),
)

function conversationDocument(
  overrides: Partial<DoctorsConversationDocument> = {},
): DoctorsConversationDocument {
  return {
    id: 'doc-1',
    conversationId: 'conv-1',
    documentName: 'angiography-report-2024-11.pdf',
    documentType: 'pdf',
    documentSizeInMb: 3,
    documentSizeInBytes: 2_516_582,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    status: 'ready',
    progress: 100,
    errorLabel: null,
    ...overrides,
  }
}

interface MountPanelOptions {
  readonly documents?: DoctorsConversationDocument[]
  readonly overrides?: Record<string, unknown>
}
/** Mount the actual panel with synthetic documents and optional prop overrides. */
function mountPanel({
  documents = [],
  overrides = {},
}: MountPanelOptions = {}): ReturnType<typeof mount> {
  return mount(DoctorsDocumentsPanel, {
    props: {
      conversationId: 'conv-1',
      conversationDocuments: documents,
      isOpen: true,
      citations: [],
      doctorId: 'doc-1',
      deployEnv: 'local',
      ...overrides,
    },
  })
}

describe('DoctorsDocumentsPanel', (): void => {
  it('A125 lays out thirty source cards from read-only citations', async (): Promise<void> => {
    const citations: ReturnType<typeof readonly> = readonly(
      Array.from(
        { length: 30 },
        (_: unknown, index: number): DoctorsCitation => ({
          tier: 1,
          badge: 'Reference',
          year: '2026',
          title: `Source ${index}`,
          meta: 'Fixture',
        }),
      ),
    )
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [],
      overrides: { citations },
    })
    await wrapper.findAll('.doctors-docs-tab')[1]!.trigger('click')
    expect(wrapper.findAll('.doctors-drawer-card')).toHaveLength(30)
    wrapper.unmount()
  })
  beforeEach((): void => {
    chatApi = createChatApi()
    createChatTestStore({ api: chatApi })
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('renders the empty state when the conversation has no documents', (): void => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [],
    })

    expect(wrapper.find('.doctors-docs-empty').exists()).toBe(true)
    expect(wrapper.find('.doctors-docs-empty-title').text()).toBe(
      'No documents yet',
    )
  })

  it('renders one card per conversation document', (): void => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [
        conversationDocument(),
        conversationDocument({ id: 'doc-2', documentName: 'labs.pdf' }),
      ],
    })

    expect(wrapper.findAll('.doctors-doc-card')).toHaveLength(2)
  })

  it('renders the storage path prefix in the footer', (): void => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [],
    })

    expect(wrapper.find('.doctors-docs-footer-path').text()).toBe(
      'local/medask_doctors_backend/conversation_files/doctors/doc-1/conversations/conv-1/',
    )
  })

  it('renders no bucket name in the footer path', (): void => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [],
    })

    expect(wrapper.find('.doctors-docs-footer-path').text()).not.toContain(
      'sentinel-',
    )
  })

  it('switches between the Documents and Sources tabs', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [conversationDocument()],
    })
    const tabs: DOMWrapper<Element>[] = wrapper.findAll('.doctors-docs-tab')
    const tabpanelStyle: (index: number) => string = (index: number): string =>
      wrapper.findAll('.doctors-docs-tabpanel')[index]?.attributes('style') ??
      ''

    expect(tabs[0]?.classes()).toContain('is-active')
    expect(tabpanelStyle(0)).not.toContain('display: none')

    await tabs[1]?.trigger('click')
    expect(tabs[1]?.classes()).toContain('is-active')
    expect(tabpanelStyle(0)).toContain('display: none')
    expect(tabpanelStyle(1)).not.toContain('display: none')

    await tabs[0]?.trigger('click')
    expect(tabpanelStyle(0)).not.toContain('display: none')
  })

  it('shows the document count and total size in the subtitle', (): void => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [
        conversationDocument(),
        conversationDocument({ id: 'doc-2', documentSizeInBytes: 1_048_576 }),
      ],
    })

    expect(wrapper.find('.doctors-docs-subtitle').text()).toBe(
      '2 documents · 3.4 MB',
    )
  })

  it('excludes failed documents from the count and total size', (): void => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [
        conversationDocument(),
        conversationDocument({
          id: 'doc-failed',
          status: 'failed',
          errorLabel: 'boom',
        }),
      ],
    })

    expect(wrapper.find('.doctors-docs-subtitle').text()).toBe(
      '1 document · 2.4 MB',
    )
    expect(wrapper.findAll('.doctors-doc-card')).toHaveLength(2)
  })

  it('hides the storage footer and emits files on an empty conversation route', async (): Promise<void> => {
    const chatStore: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [],
      overrides: { conversationId: '' },
    })
    const file: File = new File([new Uint8Array(8)], 'report.pdf', {
      type: 'application/pdf',
    })

    await wrapper
      .findComponent({ name: 'DoctorsDropzone' })
      .vm.$emit('files', { files: [file] })

    expect(wrapper.find('.doctors-docs-footer').exists()).toBe(false)
    expect(wrapper.emitted('uploadFiles')).toEqual([[{ files: [file] }]])
    expect(chatStore.conversationDocuments).toEqual([])
    expect(chatStore.hasUploadsInFlight).toBe(false)
  })

  it('uploads through the real store when the panel dropzone emits files', async (): Promise<void> => {
    const chatStore: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const uploads: string[] = []
    chatApi.conversationDocuments.upload = async (
      options: Parameters<
        MedaskDoctorsChatApi['conversationDocuments']['upload']
      >[0],
    ): Promise<MedaskDoctorsApiConversationDocument> => {
      uploads.push(`${options.conversationId}:${options.file.name}`)
      return {
        id: 'doc-1',
        conversation_id: options.conversationId,
        document_name: options.file.name,
        document_type: 'pdf',
        document_size_in_mb: 1,
        document_size_in_bytes: 8,
        created_at: null,
        updated_at: null,
      }
    }
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [],
    })
    const file: File = new File([new Uint8Array(8)], 'report.pdf', {
      type: 'application/pdf',
    })

    await wrapper
      .findComponent({ name: 'DoctorsDropzone' })
      .vm.$emit('files', { files: [file] })

    await flushPromises()
    expect(uploads).toEqual(['conv-1:report.pdf'])
    expect(chatStore.conversationDocuments).toMatchObject([
      { id: 'doc-1', status: 'ready' },
    ])
    // Existing store policy attaches every successful upload, including panel uploads.
    expect(chatStore.pendingAttachmentIds).toEqual(['doc-1'])
  })

  it('calls removeConversationDocument when a card emits remove', async (): Promise<void> => {
    const chatStore: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const removals: Array<
      Parameters<MedaskDoctorsChatApi['conversationDocuments']['remove']>[0]
    > = []
    chatApi.conversationDocuments.remove = async (
      options: Parameters<
        MedaskDoctorsChatApi['conversationDocuments']['remove']
      >[0],
    ): Promise<void> => {
      removals.push(options)
    }
    chatApi.conversationDocuments.list = async (): Promise<
      MedaskDoctorsApiConversationDocument[]
    > => [
      {
        id: 'doc-1',
        conversation_id: 'conv-1',
        document_name: 'report.pdf',
        document_type: 'pdf',
        document_size_in_mb: 1,
        document_size_in_bytes: 8,
        created_at: null,
        updated_at: null,
      },
    ]
    await chatStore.loadConversationDocuments({ conversationId: 'conv-1' })
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [conversationDocument()],
    })

    await wrapper
      .findComponent({ name: 'DoctorsDocumentCard' })
      .vm.$emit('remove', { conversationDocumentId: 'doc-1' })

    expect(removals).toEqual([
      {
        conversationId: 'conv-1',
        conversationDocumentId: 'doc-1',
      },
    ])
    expect(chatStore.conversationDocuments).toEqual([])
  })

  it('re-emits attach when a card emits attach', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [conversationDocument()],
    })

    await wrapper
      .findComponent({ name: 'DoctorsDocumentCard' })
      .vm.$emit('attach', { conversationDocumentId: 'doc-1' })

    expect(wrapper.emitted('attach')).toEqual([
      [{ conversationDocumentId: 'doc-1' }],
    ])
  })

  it('emits close when the close button is clicked', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [],
    })

    await wrapper.find('.doctors-docs-close').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })
  it('exposes keyboard-scrollable documents and sources content when open', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mountPanel> = mountPanel({
      documents: [
        conversationDocument({
          status: 'failed',
          errorLabel: 'Layout fixture upload failed '.repeat(30),
        }),
      ],
      overrides: {
        citations: [
          {
            tier: 1,
            badge: 'Reference',
            year: '2026',
            title: 'Layout-only source',
            meta: 'Synthetic fixture',
          },
        ],
      },
    })
    try {
      const body: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get(
        '.doctors-docs-body',
      )
      expect(body.attributes()).toMatchObject({
        tabindex: '0',
        role: 'region',
        'aria-label': 'Documents and sources',
      })
      expect(body.text()).toContain('Layout fixture upload failed')
      await wrapper.get('.doctors-docs-tab:nth-child(2)').trigger('click')
      expect(body.text()).toContain('Layout-only source')
      expect(
        wrapper
          .get('.doctors-docs-tab:nth-child(2)')
          .attributes('aria-selected'),
      ).toBe('true')
      await wrapper.get('.doctors-docs-close').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
      await wrapper.setProps({ conversationDocuments: [], citations: [] })
      expect(body.text()).toContain('No documents yet')
    } finally {
      wrapper.unmount()
    }
  })
})
