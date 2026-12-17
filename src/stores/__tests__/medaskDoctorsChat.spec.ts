import type {
  DoctorsConversationDocument,
  DoctorsConversationSummary,
  MedaskDoctorsApiCreatedConversation,
} from '@/types/medaskDoctors'
import type { Mock, MockedFunction } from 'vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createChatApi,
  createChatTestStore,
  createScriptedChatStream,
  stubChatStreamFetch,
} from '@/lib/__tests__/chatStreamTestDoubles'
import type { MedaskDoctorsChatApi } from '@/api/medaskDoctorsChatApi'
import type { CreateConversationResult } from '@/stores/medaskDoctorsChat'
let chatApi: MedaskDoctorsChatApi
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import type {
  MedaskDoctorsAgentSpeedMode,
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiConversationDocument,
  MedaskDoctorsApiMessage,
} from '@/types/medaskDoctors'

function apiConversation(
  overrides: Partial<MedaskDoctorsApiConversation> = {},
): MedaskDoctorsApiConversation {
  return {
    id: 'conv-1',
    doctor_id: 'doctor-1',
    lattice_conversation_id: null,
    title: 'Hypertension review',
    created_at: '2026-06-28T10:00:00.000000+00:00',
    updated_at: '2026-06-28T10:05:00.000000+00:00',
    ...overrides,
  }
}

function apiMessage(
  overrides: Partial<MedaskDoctorsApiMessage> = {},
): MedaskDoctorsApiMessage {
  return {
    id: 'msg-1',
    conversation_id: 'conv-1',
    role: 'user',
    status: 'completed',
    request_id: 'req-1',
    content: 'A question',
    lattice_message_id: null,
    lattice_conversation_id: null,
    model_name: null,
    tokens_in: null,
    tokens_out: null,
    latency_ms: null,
    error_code: null,
    error_message: null,
    ...overrides,
  }
}

function stubSidebar(): void {
  ;(chatApi.conversations.list = vi.fn(
    chatApi.conversations.list,
  )).mockResolvedValue([apiConversation()])
  ;(chatApi.doctorsMe.usage = vi.fn(chatApi.doctorsMe.usage)).mockResolvedValue(
    {
      used_percentage: 12,
      resets_at_label: 'Resets at 12:00 AM',
    },
  )
  ;(chatApi.doctorsMe.sidebarSummary = vi.fn(
    chatApi.doctorsMe.sidebarSummary,
  )).mockResolvedValue({
    doctor_name: 'Dr. Priya Sharma',
    specialty_label: 'Cardiology',
    location_label: 'IN',
    initials: 'PS',
  })
}

interface SeedTitleOptions {
  readonly store: ReturnType<typeof useMedaskDoctorsChatStore>
  readonly title: string | null
}
async function seedTitle(options: SeedTitleOptions): Promise<void> {
  chatApi.conversations.get = async (): Promise<MedaskDoctorsApiConversation> =>
    apiConversation({ title: options.title })
  chatApi.conversations.listMessages = async (): Promise<never[]> => []
  options.store.selectConversation({ conversationId: 'conv-1' })
  await options.store.loadConversation({ conversationId: 'conv-1' })
}

describe('useMedaskDoctorsChatStore', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    chatApi = createChatApi()
    createChatTestStore({ api: chatApi })
  })

  afterEach((): void => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('loads the sidebar from the backend (conversations, usage, summary)', async (): Promise<void> => {
    stubSidebar()

    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadSidebar()

    expect(store.conversations).toHaveLength(1)
    expect(store.conversations[0]?.title).toBe('Hypertension review')
    expect(store.conversations[0]?.createdAt).toBe(
      '2026-06-28T10:00:00.000000+00:00',
    )
    expect(store.usage?.used_percentage).toBe(12)
    expect(store.sidebarSummary?.initials).toBe('PS')
  })

  it('keeps the accounting facts of the usage snapshot for the usage card', async (): Promise<void> => {
    stubSidebar()
    vi.mocked(chatApi.doctorsMe.usage).mockResolvedValue({
      used_percentage: 12,
      resets_at_label: 'Resets at 12:00 AM',
      accounting_enforcement_mode: 'enforced',
      allocation_state: 'allocated',
      team_name: 'Riverside Clinic',
      available_allocation_credits: -35,
      doctor_credits_used: 60,
      partially_measured_usage_count: 0,
      unmeasured_usage_count: 1,
      is_over_limit: true,
    })

    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadSidebar()

    expect(store.usage).toEqual({
      used_percentage: 12,
      resets_at_label: 'Resets at 12:00 AM',
      accounting_enforcement_mode: 'enforced',
      allocation_state: 'allocated',
      team_name: 'Riverside Clinic',
      available_allocation_credits: -35,
      doctor_credits_used: 60,
      partially_measured_usage_count: 0,
      unmeasured_usage_count: 1,
      is_over_limit: true,
    })
  })

  it('enumerates sequential pages and globally orders creation with first-seen identity', async (): Promise<void> => {
    stubSidebar()
    const firstPage: MedaskDoctorsApiConversation[] = Array.from(
      { length: 50 },
      (_value: unknown, index: number): MedaskDoctorsApiConversation =>
        apiConversation({
          id: `page-${index}`,
          created_at: '2026-01-01T00:00:00Z',
        }),
    )
    vi.mocked(chatApi.conversations.list)
      .mockReset()
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce([
        apiConversation({
          id: 'newest',
          created_at: '2027-01-01T00:00:00Z',
          updated_at: null,
        }),
        apiConversation({ id: 'page-0', title: 'Duplicate', created_at: null }),
      ])
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadSidebar()
    expect(chatApi.conversations.list).toHaveBeenNthCalledWith(1, {
      page: 1,
      per_page: 50,
    })
    expect(chatApi.conversations.list).toHaveBeenNthCalledWith(2, {
      page: 2,
      per_page: 50,
    })
    expect(store.conversations).toHaveLength(51)
    expect(store.sortedConversations[0]?.id).toBe('newest')
    expect(
      store.conversations.find(
        (row: DoctorsConversationSummary): boolean => row.id === 'page-0',
      )?.title,
    ).toBe('Hypertension review')
  })

  it.each([null, 'invalid', '2027-01-01T00:00:00Z'])(
    'preserves known raw creation on list refresh with %s',
    async (incoming: string | null): Promise<void> => {
      stubSidebar()
      const store: ReturnType<typeof useMedaskDoctorsChatStore> =
        useMedaskDoctorsChatStore()
      await store.loadSidebar()
      vi.mocked(chatApi.conversations.list).mockResolvedValue([
        apiConversation({ created_at: incoming }),
      ])
      await store.loadSidebar()
      expect(store.conversations[0]?.createdAt).toBe(
        '2026-06-28T10:00:00.000000+00:00',
      )
    },
  )

  it('admits GET summary before active transcript assignment and fills unknown creation', async (): Promise<void> => {
    ;(chatApi.conversations.get = vi.fn(
      chatApi.conversations.get,
    )).mockResolvedValue(apiConversation())
    ;(chatApi.conversations.listMessages = vi.fn(
      chatApi.conversations.listMessages,
    )).mockResolvedValue([])
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.selectConversation({ conversationId: 'conv-1' })
    await store.loadConversation({ conversationId: 'conv-1' })
    expect(store.conversations[0]?.createdAt).toBe(
      '2026-06-28T10:00:00.000000+00:00',
    )
    vi.mocked(chatApi.conversations.get).mockResolvedValue(
      apiConversation({ created_at: null }),
    )
    store.selectConversation({ conversationId: 'conv-1' })
    await store.loadConversation({ conversationId: 'conv-1' })
    expect(store.conversations).toHaveLength(1)
    expect(store.conversations[0]?.createdAt).toBe(
      '2026-06-28T10:00:00.000000+00:00',
    )
  })

  it('retains immediately admitted POST creation after omitted refresh and restores epoch compatibility', async (): Promise<void> => {
    stubSidebar()
    ;(chatApi.conversations.create = vi.fn(
      chatApi.conversations.create,
    )).mockResolvedValue({
      conversation_id: 'post-new',
      title: 'POST title',
      lattice_conversation_id: null,
      created_at: '2027-01-01T00:00:00Z',
    })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.createConversationFromQuestion({ question: 'POST title' })
    expect(
      store.conversations.find(
        (row: DoctorsConversationSummary): boolean => row.id === 'post-new',
      ),
    ).toMatchObject({
      createdAt: '2027-01-01T00:00:00Z',
      updated_at: '1970-01-01T00:00:00.000Z',
    })
    expect(store.sortedConversations[0]?.id).toBe('post-new')
  })

  it('fills unknown creation on matching rename but never inserts missing rename rows', async (): Promise<void> => {
    stubSidebar()
    vi.mocked(chatApi.conversations.list).mockResolvedValue([
      apiConversation({ created_at: null }),
    ])
    ;(chatApi.conversations.rename = vi.fn(
      chatApi.conversations.rename,
    )).mockResolvedValue(apiConversation({ title: null }))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadSidebar()
    await store.renameConversation({
      conversationId: 'conv-1',
      title: 'Renamed',
    })
    expect(store.conversations[0]).toMatchObject({
      title: 'Renamed',
      createdAt: '2026-06-28T10:00:00.000000+00:00',
    })
    vi.mocked(chatApi.conversations.rename).mockResolvedValue(
      apiConversation({ created_at: '2027-01-01T00:00:00Z' }),
    )
    await store.renameConversation({
      conversationId: 'conv-1',
      title: 'Again',
    })
    expect(store.conversations[0]?.createdAt).toBe(
      '2026-06-28T10:00:00.000000+00:00',
    )
    await store.renameConversation({
      conversationId: 'missing',
      title: 'Missing',
    })
    expect(store.conversations).toHaveLength(1)
  })

  it.each([0, 1, 50, 100])(
    'terminates after the complete finite %i-row list',
    async (count: number): Promise<void> => {
      stubSidebar()
      vi.mocked(chatApi.conversations.list).mockImplementation(
        async (
          params: { page?: number; per_page?: number } | undefined,
        ): Promise<MedaskDoctorsApiConversation[]> =>
          Array.from(
            {
              length: Math.min(
                50,
                Math.max(0, count - ((params?.page ?? 1) - 1) * 50),
              ),
            },
            (_value: unknown, index: number): MedaskDoctorsApiConversation =>
              apiConversation({ id: `row-${params?.page}-${index}` }),
          ),
      )
      const store: ReturnType<typeof useMedaskDoctorsChatStore> =
        useMedaskDoctorsChatStore()
      await store.loadSidebar()
      expect(store.conversations).toHaveLength(count)
      expect(chatApi.conversations.list).toHaveBeenCalledTimes(
        Math.floor(count / 50) + 1,
      )
    },
  )

  it.each(['repeated page', 'later page', 'usage', 'profile'])(
    'retains the complete snapshot after %s failure',
    async (failure: string): Promise<void> => {
      stubSidebar()
      const store: ReturnType<typeof useMedaskDoctorsChatStore> =
        useMedaskDoctorsChatStore()
      await store.loadSidebar()
      const previous: string = JSON.stringify({
        conversations: store.conversations,
        usage: store.usage,
        profile: store.sidebarSummary,
      })
      const full: MedaskDoctorsApiConversation[] = Array.from(
        { length: 50 },
        (_value: unknown, index: number): MedaskDoctorsApiConversation =>
          apiConversation({ id: `next-${index}` }),
      )
      const list: MockedFunction<
        (params?: {
          page?: number
          per_page?: number
        }) => Promise<MedaskDoctorsApiConversation[]>
      > = vi.mocked(chatApi.conversations.list).mockReset()
      if (failure === 'repeated page') list.mockResolvedValue(full)
      if (failure === 'later page')
        list
          .mockResolvedValueOnce(full)
          .mockRejectedValueOnce(new Error('later page'))
      if (failure === 'usage' || failure === 'profile')
        list.mockResolvedValue([])
      if (failure === 'usage')
        vi.mocked(chatApi.doctorsMe.usage).mockRejectedValue(new Error('usage'))
      if (failure === 'profile')
        vi.mocked(chatApi.doctorsMe.sidebarSummary).mockRejectedValue(
          new Error('profile'),
        )
      await expect(store.loadSidebar()).rejects.toThrow(
        failure === 'repeated page'
          ? 'Conversation history pagination made no progress.'
          : failure,
      )
      expect(
        JSON.stringify({
          conversations: store.conversations,
          usage: store.usage,
          profile: store.sidebarSummary,
        }),
      ).toBe(previous)
      expect(store.isLoading).toBe(false)
    },
  )

  it('removes vanished initial rows but retains GET additions made during a deferred list', async (): Promise<void> => {
    stubSidebar()
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadSidebar()
    let resolveList!: (rows: MedaskDoctorsApiConversation[]) => void
    vi.mocked(chatApi.conversations.list).mockImplementationOnce(
      (): Promise<MedaskDoctorsApiConversation[]> =>
        new Promise(
          (
            resolve: (
              value:
                | MedaskDoctorsApiConversation[]
                | PromiseLike<MedaskDoctorsApiConversation[]>,
            ) => void,
          ): void => {
            resolveList = resolve
          },
        ),
    )
    const loading: Promise<void> = store.loadSidebar()
    ;(chatApi.conversations.get = vi.fn(
      chatApi.conversations.get,
    )).mockResolvedValue(apiConversation({ id: 'added' }))
    ;(chatApi.conversations.listMessages = vi.fn(
      chatApi.conversations.listMessages,
    )).mockResolvedValue([])
    await store.loadConversation({ conversationId: 'added' })
    resolveList([])
    await loading
    expect(
      store.conversations.map(
        (row: DoctorsConversationSummary): string => row.id,
      ),
    ).toEqual(['added'])
  })

  it.each(['present', 'omitted', 'failed', 'null-filled'])(
    'retains POST authority with unconditional final restoration after %s refresh',
    async (refresh: string): Promise<void> => {
      stubSidebar()
      ;(chatApi.conversations.create = vi.fn(
        chatApi.conversations.create,
      )).mockResolvedValue({
        conversation_id: 'post',
        title: 'POST',
        lattice_conversation_id: null,
        created_at: refresh === 'null-filled' ? null : '2026-01-01T00:00:00Z',
      })
      const list: MockedFunction<
        (params?: {
          page?: number
          per_page?: number
        }) => Promise<MedaskDoctorsApiConversation[]>
      > = vi.mocked(chatApi.conversations.list)
      if (refresh === 'failed')
        list.mockRejectedValue(new Error('refresh failed'))
      else
        list.mockResolvedValue(
          refresh === 'omitted'
            ? []
            : [
                apiConversation({
                  id: 'post',
                  title: 'List',
                  created_at: '2027-01-01T00:00:00Z',
                }),
              ],
        )
      const store: ReturnType<typeof useMedaskDoctorsChatStore> =
        useMedaskDoctorsChatStore()
      const creating: Promise<CreateConversationResult> =
        store.createConversationForUpload()
      if (refresh === 'failed')
        await expect(creating).rejects.toThrow('refresh failed')
      else await creating
      expect(store.conversations).toHaveLength(1)
      expect(store.conversations[0]).toMatchObject({
        id: 'post',
        title: 'POST',
        createdAt:
          refresh === 'null-filled'
            ? '2027-01-01T00:00:00Z'
            : '2026-01-01T00:00:00Z',
        updated_at: '1970-01-01T00:00:00.000Z',
      })
      expect(chatApi.conversations.create).toHaveBeenCalledTimes(1)
    },
  )

  it('loads a conversation and maps its persisted messages', async (): Promise<void> => {
    ;(chatApi.conversations.get = vi.fn(
      chatApi.conversations.get,
    )).mockResolvedValue(apiConversation())
    ;(chatApi.conversations.listMessages = vi.fn(
      chatApi.conversations.listMessages,
    )).mockResolvedValue([
      apiMessage({ id: 'm1', role: 'user', content: 'Question?' }),
      apiMessage({
        id: 'm2',
        role: 'assistant',
        content: 'Answer.',
        status: 'completed',
      }),
    ])

    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.selectConversation({ conversationId: 'conv-1' })
    await store.loadConversation({ conversationId: 'conv-1' })

    expect(store.activeConversationId).toBe('conv-1')
    expect(store.messages).toHaveLength(2)
    expect(store.messages[1]?.role).toBe('assistant')
    expect(store.messages[1]?.status).toBe('completed')
  })

  it('creates a conversation and stashes the pending first message', async (): Promise<void> => {
    ;(chatApi.conversations.create = vi.fn(
      chatApi.conversations.create,
    )).mockResolvedValue({
      conversation_id: 'conv-new',
      lattice_conversation_id: null,
      title: 'New question',
      created_at: null,
    })
    stubSidebar()

    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const created: CreateConversationResult =
      await store.createConversationFromQuestion({
        question: 'New question',
      })

    expect(created).toMatchObject({
      kind: 'created',
      conversation: { id: 'conv-new' },
    })
    chatApi.conversations.get =
      async (): Promise<MedaskDoctorsApiConversation> =>
        apiConversation({ id: 'conv-new' })
    chatApi.conversations.listMessages = async (): Promise<never[]> => []
    const sent: string[] = []
    vi.stubGlobal(
      'fetch',
      async (_url: string, init: RequestInit): Promise<Response> => {
        sent.push(JSON.parse(String(init.body)).content)
        return new Response('event: control\ndata: {"type":"done"}\n\n')
      },
    )
    await store.loadConversation({ conversationId: 'conv-new' })
    await store.loadConversation({ conversationId: 'conv-new' })
    expect(sent).toEqual(['New question'])
  })

  it('derives the new conversation title from the question', async (): Promise<void> => {
    const createSpy: Mock<
      (params: {
        title?: string
        specialty?: string
        country_code?: string
      }) => Promise<MedaskDoctorsApiCreatedConversation>
    > = (chatApi.conversations.create = vi.fn(
      chatApi.conversations.create,
    )).mockResolvedValue({
      conversation_id: 'conv-new',
      lattice_conversation_id: null,
      title: null,
      created_at: null,
    })
    stubSidebar()

    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.createConversationFromQuestion({
      question: '  What is the first-line treatment?  ',
    })

    expect(createSpy).toHaveBeenCalledWith({
      title: 'What is the first-line treatment?',
    })
  })

  it('caps the derived title at 120 characters', async (): Promise<void> => {
    const createSpy: Mock<
      (params: {
        title?: string
        specialty?: string
        country_code?: string
      }) => Promise<MedaskDoctorsApiCreatedConversation>
    > = (chatApi.conversations.create = vi.fn(
      chatApi.conversations.create,
    )).mockResolvedValue({
      conversation_id: 'conv-new',
      lattice_conversation_id: null,
      title: null,
      created_at: null,
    })
    stubSidebar()

    const longQuestion: string = 'a'.repeat(200)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.createConversationFromQuestion({ question: longQuestion })

    const titleArg: string = createSpy.mock.calls[0]?.[0]?.title ?? ''
    expect(titleArg).toHaveLength(120)
  })

  it('agentSpeedMode defaults to instant on a fresh store', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    expect(store.agentSpeedMode).toBe('instant')
  })

  it('setAgentSpeedMode updates agentSpeedMode state', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.setAgentSpeedMode('professional')
    expect(store.agentSpeedMode).toBe('professional')
  })

  it('persists agentSpeedMode to localStorage when it changes', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.setAgentSpeedMode('thinking')
    const raw: string | null = localStorage.getItem(
      'medask_doctors_agent_speed_mode',
    )
    expect(raw).not.toBeNull()
    const parsed: unknown = JSON.parse(raw!)
    expect(parsed).toBe('thinking')
  })

  it('hydrates agentSpeedMode from localStorage on store creation', (): void => {
    localStorage.setItem(
      'medask_doctors_agent_speed_mode',
      JSON.stringify('professional'),
    )
    createChatTestStore({ api: chatApi })
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    expect(store.agentSpeedMode).toBe('professional')
  })

  it('ignores an invalid localStorage value for agentSpeedMode and defaults to instant', (): void => {
    localStorage.setItem(
      'medask_doctors_agent_speed_mode',
      JSON.stringify('hyper'),
    )
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const mode: MedaskDoctorsAgentSpeedMode = store.agentSpeedMode
    expect(mode).toBe('instant')
  })
})

function apiConversationDocument(
  overrides: Partial<MedaskDoctorsApiConversationDocument> = {},
): MedaskDoctorsApiConversationDocument {
  return {
    id: 'doc-1',
    conversation_id: 'conv-1',
    document_name: 'discharge summary.pdf',
    document_type: 'pdf',
    document_size_in_mb: 1,
    document_size_in_bytes: 1_048_576,
    created_at: '2026-08-15T00:00:00Z',
    updated_at: '2026-08-15T00:00:00Z',
    ...overrides,
  }
}

function buildFile(name: string = 'discharge summary.pdf'): File {
  return new File([new Uint8Array(1024)], name, { type: 'application/pdf' })
}

describe('conversation documents', (): void => {
  beforeEach((): void => {
    chatApi = createChatApi()
    createChatTestStore({ api: chatApi })
  })

  afterEach((): void => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('keeps an empty-id upload as a defensive invariant with a neutral retry message', async (): Promise<void> => {
    const uploadSpy: Mock<
      (params: {
        conversationId: string
        file: File
        onProgress?: (percent: number) => void
      }) => Promise<MedaskDoctorsApiConversationDocument>
    > = (chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    ))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.uploadConversationDocument({
      conversationId: '',
      file: buildFile(),
      attachToComposer: true,
    })

    expect(uploadSpy).not.toHaveBeenCalled()
    expect(store.conversationDocuments).toHaveLength(0)
    expect(store.pendingAttachmentIds).toHaveLength(0)
  })

  it('creates one fresh conversation across simultaneous upload and question reservations', async (): Promise<void> => {
    const createSpy: Mock<
      (params: {
        title?: string
        specialty?: string
        country_code?: string
      }) => Promise<MedaskDoctorsApiCreatedConversation>
    > = (chatApi.conversations.create = vi.fn(
      chatApi.conversations.create,
    )).mockResolvedValue({
      conversation_id: 'conv-new',
      lattice_conversation_id: null,
      title: null,
      created_at: null,
    })
    stubSidebar()
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    const [uploadConversation, questionConversation] = await Promise.all([
      store.createConversationForUpload(),
      store.createConversationFromQuestion({ question: 'What is the dose?' }),
    ])

    expect(createSpy).toHaveBeenCalledOnce()
    expect(uploadConversation).toMatchObject({
      kind: 'created',
      conversation: { id: 'conv-new' },
    })
    expect(questionConversation).toMatchObject({
      kind: 'created',
      conversation: { id: 'conv-new' },
    })
    expect(store.activeConversationId).toBe(null)
    const stream: ReturnType<typeof createScriptedChatStream> =
      createScriptedChatStream()
    const recording: ReturnType<typeof stubChatStreamFetch> =
      stubChatStreamFetch({
        scriptedChatStreamsByConversationId: new Map([['conv-new', [stream]]]),
      })
    chatApi.conversations.get =
      async (): Promise<MedaskDoctorsApiConversation> =>
        apiConversation({ id: 'conv-new', title: null })
    store.selectConversation({ conversationId: 'conv-new' })
    await store.loadConversation({ conversationId: 'conv-new' })
    for (let tick: number = 0; tick < 20; tick += 1) await Promise.resolve()
    expect(recording.requests).toHaveLength(1)
    expect(recording.requests[0]).toMatchObject({
      conversationId: 'conv-new',
      body: { content: 'What is the dose?' },
    })
    stream.end()
    await store.loadConversation({ conversationId: 'conv-new' })
    expect(recording.requests).toHaveLength(1)
  })

  it('resets stale conversation state before creating a fresh upload conversation', async (): Promise<void> => {
    const createSpy: Mock<
      (params: {
        title?: string
        specialty?: string
        country_code?: string
      }) => Promise<MedaskDoctorsApiCreatedConversation>
    > = (chatApi.conversations.create = vi.fn(
      chatApi.conversations.create,
    )).mockResolvedValue({
      conversation_id: 'conv-new',
      lattice_conversation_id: null,
      title: null,
      created_at: null,
    })
    stubSidebar()
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    chatApi.conversations.get =
      async (): Promise<MedaskDoctorsApiConversation> =>
        apiConversation({ id: 'conv-previous', title: 'Prior conversation' })
    chatApi.conversations.listMessages = async (): Promise<
      MedaskDoctorsApiMessage[]
    > => [apiMessage({ content: 'Prior question' })]
    store.selectConversation({ conversationId: 'conv-previous' })
    await store.loadConversation({ conversationId: 'conv-previous' })
    store.pendingAttachmentIds.push('doc-previous')
    store.toggleDocumentsPanel()

    store.beginNewChatLifecycle()
    const conversation: CreateConversationResult =
      await store.createConversationForUpload()

    expect(createSpy).toHaveBeenCalledOnce()
    expect(conversation).toMatchObject({
      kind: 'created',
      conversation: { id: 'conv-new' },
    })
    expect(store.activeConversationId).toBe(null)
    expect(store.activeConversationTitle).toBeNull()
    expect(store.messages).toEqual([])
    expect(store.pendingAttachmentIds).toEqual([])
    expect(store.isDocumentsPanelOpen).toBe(true) // the doctor opened it; a new chat does not close it
  })

  it('retries fresh creation after a failed reservation', async (): Promise<void> => {
    const createSpy: Mock<
      (params: {
        title?: string
        specialty?: string
        country_code?: string
      }) => Promise<MedaskDoctorsApiCreatedConversation>
    > = (chatApi.conversations.create = vi.fn(chatApi.conversations.create))
    createSpy.mockRejectedValueOnce(new Error('creation failed'))
    createSpy.mockResolvedValueOnce({
      conversation_id: 'conv-retry',
      lattice_conversation_id: null,
      title: null,
      created_at: null,
    })
    stubSidebar()
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await expect(store.createConversationForUpload()).rejects.toThrow(
      'creation failed',
    )
    const conversation: CreateConversationResult =
      await store.createConversationForUpload()

    expect(createSpy).toHaveBeenCalledTimes(2)
    expect(conversation).toMatchObject({
      kind: 'created',
      conversation: { id: 'conv-retry' },
    })
  })

  it('replaces documents wholesale when no upload handoff is recorded', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.list = vi.fn(
      chatApi.conversationDocuments.list,
    )).mockResolvedValue([
      apiConversationDocument({ id: 'doc-server' }),
    ] as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.conversationDocuments.push({
      id: 'placeholder',
      conversationId: 'conv-1',
      documentName: 'pending.pdf',
      documentType: 'pdf',
      documentSizeInMb: null,
      documentSizeInBytes: 10,
      createdAt: '2026-08-16T00:00:00Z',
      updatedAt: null,
      status: 'uploading',
      progress: 0,
      errorLabel: null,
    })

    await store.loadConversationDocuments({ conversationId: 'conv-1' })

    expect(
      store.conversationDocuments.map(
        (document: DoctorsConversationDocument): string => document.id,
      ),
    ).toEqual(['doc-server'])
  })

  it('reconciles an upload placeholder with a handoff document list response', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.list = vi.fn(
      chatApi.conversationDocuments.list,
    )).mockResolvedValue([apiConversationDocument()] as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.beginUploadHandoff({
      conversationId: 'conv-1',
      chatAccessTicket: store.captureChatAccessTicket()!,
    })
    store.conversationDocuments.push({
      id: 'placeholder',
      conversationId: 'conv-1',
      documentName: 'discharge summary.pdf',
      documentType: 'pdf',
      documentSizeInMb: null,
      documentSizeInBytes: 1_048_576,
      createdAt: '2026-08-16T00:00:00Z',
      updatedAt: null,
      status: 'uploading',
      progress: 20,
      errorLabel: null,
    })
    store.pendingAttachmentIds.push('unrelated-attachment')

    await store.loadConversationDocuments({ conversationId: 'conv-1' })

    expect(store.conversationDocuments).toHaveLength(1)
    expect(store.conversationDocuments[0]?.id).toBe('doc-1')
    expect(store.pendingAttachmentIds).toEqual(['unrelated-attachment'])
  })

  it('appends an uploading entry then replaces it with the ready document on success', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockResolvedValue(apiConversationDocument() as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    expect(store.conversationDocuments).toHaveLength(1)
    expect(store.conversationDocuments[0]?.id).toBe('doc-1')
    expect(store.conversationDocuments[0]?.status).toBe('ready')
    expect(store.conversationDocuments[0]?.documentName).toBe(
      'discharge summary.pdf',
    )
  })

  it('marks the entry failed and keeps it in the list when the upload rejects', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockRejectedValue(new Error('Upload failed — network error'))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    expect(store.conversationDocuments).toHaveLength(1)
    expect(store.conversationDocuments[0]?.status).toBe('failed')
    expect(store.conversationDocuments[0]?.errorLabel).toBe(
      'Upload failed — network error',
    )
  })

  it('attaches a completed composer upload to the next turn', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockResolvedValue(apiConversationDocument() as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    expect(store.pendingAttachmentIds).toEqual(['doc-1'])
  })

  it('attaches a completed panel-dropzone upload to the next turn (sidebar uploads must reach the server)', async (): Promise<void> => {
    // Regression: a right-hand-sidebar upload used attachToComposer:false and
    // never entered pendingAttachmentIds, so the next send shipped
    // conversation_document_ids: [] and the LLM never saw the document.
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockResolvedValue(apiConversationDocument() as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: false,
    })

    expect(store.pendingAttachmentIds).toEqual(['doc-1'])
  })

  it('does not double-attach when the same document id is already pending', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockResolvedValue(apiConversationDocument() as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.pendingAttachmentIds.push('doc-1')

    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: false,
    })

    expect(store.pendingAttachmentIds).toEqual(['doc-1'])
  })

  it('reports uploads in flight while the request is unsettled and clears the gate on completion', async (): Promise<void> => {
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
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    const upload: Promise<void> = store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    expect(store.hasUploadsInFlight).toBe(true)

    resolveUpload(apiConversationDocument())
    await upload

    expect(store.hasUploadsInFlight).toBe(false)
  })

  it('clears the in-flight gate even when the upload rejects', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockRejectedValue(new Error('network down'))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    expect(store.hasUploadsInFlight).toBe(false)
  })

  it('waitForDocumentUploads blocks until pendingAttachmentIds is populated by the in-flight upload', async (): Promise<void> => {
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
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    void store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    // The attach-first race: the send path awaits, the upload finishes mid-
    // wait, and only then may the consumer read the completed document id.
    const waiter: Promise<void> = store.waitForDocumentUploads()
    resolveUpload(apiConversationDocument())
    await waiter

    expect(store.consumePendingAttachmentIds()).toEqual(['doc-1'])
  })

  it('waitForDocumentUploads resolves immediately when no uploads are in flight', async (): Promise<void> => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.waitForDocumentUploads()

    expect(store.hasUploadsInFlight).toBe(false)
  })

  it('beginNewChatLifecycle clears the upload gate so a fresh route is never blocked by a dropped batch', (): void => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockImplementation(
      (): Promise<MedaskDoctorsApiConversationDocument> =>
        new Promise((): void => undefined),
    )
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    void store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })
    expect(store.hasUploadsInFlight).toBe(true)

    store.beginNewChatLifecycle()

    expect(store.hasUploadsInFlight).toBe(false)
  })

  it('backfills the sidebar title from the first question when the conversation was created title-less', async (): Promise<void> => {
    // Attach-first creation reserves the conversation with an empty title, so
    // the sidebar shows "New conversation". The first question is the title
    // authority — it must be renamed so the sidebar names the chat.
    const renameSpy: Mock<
      (params: {
        conversationId: string
        title: string
      }) => Promise<MedaskDoctorsApiConversation>
    > = (chatApi.conversations.rename = vi.fn(
      chatApi.conversations.rename,
    )).mockResolvedValue(
      apiConversation({ id: 'conv-1', title: 'Check these numbers' }),
    )
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await seedTitle({ store, title: null })
    store.conversations.push({
      id: 'conv-1',
      title: 'New conversation',
      last_message_preview: null,
      createdAt: null,
      updated_at: '2026-08-16T10:00:00Z',
      is_patient_scoped: false,
      patient_id: null,
    })

    await store.backfillConversationTitleFromQuestion({
      conversationId: 'conv-1',
      question: 'Check these numbers',
    })

    expect(renameSpy).toHaveBeenCalledWith({
      conversationId: 'conv-1',
      title: 'Check these numbers',
    })
    expect(store.activeConversationTitle).toBe('Check these numbers')
    expect(store.conversations[0]?.title).toBe('Check these numbers')
  })

  it('never clobbers an existing title when backfilling', async (): Promise<void> => {
    const renameSpy: Mock<
      (params: {
        conversationId: string
        title: string
      }) => Promise<MedaskDoctorsApiConversation>
    > = (chatApi.conversations.rename = vi.fn(chatApi.conversations.rename))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await seedTitle({ store, title: 'Doctor-chosen title' })

    await store.backfillConversationTitleFromQuestion({
      conversationId: 'conv-1',
      question: 'A later question',
    })

    expect(renameSpy).not.toHaveBeenCalled()
    expect(store.activeConversationTitle).toBe('Doctor-chosen title')
  })

  it('swallows a rename failure so title backfill never breaks the send', async (): Promise<void> => {
    const warning: import('vitest').MockInstance<
      (...values: unknown[]) => void
    > = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    ;(chatApi.conversations.rename = vi.fn(
      chatApi.conversations.rename,
    )).mockRejectedValue(new Error('rename endpoint down'))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await seedTitle({ store, title: null })

    await expect(
      store.backfillConversationTitleFromQuestion({
        conversationId: 'conv-1',
        question: 'Check these numbers',
      }),
    ).resolves.toBeUndefined()
    expect(store.activeConversationTitle).toBeNull()
    expect(warning).toHaveBeenCalledWith(
      'MedAsk: conversation title backfill failed:',
      expect.objectContaining({ message: 'rename endpoint down' }),
    )
  })

  it('consumePendingAttachmentIds returns and clears the pending list', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockResolvedValue(apiConversationDocument() as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    const ids: string[] = store.consumePendingAttachmentIds()

    expect(ids).toEqual(['doc-1'])
    expect(store.pendingAttachmentIds).toEqual([])
  })

  it('consumePendingAttachmentIds returns an empty array when nothing is pending', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    expect(store.consumePendingAttachmentIds()).toEqual([])
  })

  it('loadConversationDocuments maps every api row into the camelCase ui type', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.list = vi.fn(
      chatApi.conversationDocuments.list,
    )).mockResolvedValue([apiConversationDocument()] as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.loadConversationDocuments({ conversationId: 'conv-1' })

    expect(store.conversationDocuments).toHaveLength(1)
    const entry: DoctorsConversationDocument | undefined =
      store.conversationDocuments[0]
    expect(entry?.conversationId).toBe('conv-1')
    expect(entry?.documentName).toBe('discharge summary.pdf')
    expect(entry?.documentSizeInBytes).toBe(1_048_576)
    expect(entry?.status).toBe('ready')
  })

  it('updates the placeholder progress as the upload reports percentages', async (): Promise<void> => {
    const progressAtCallback: number[] = []
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockImplementation(
      async (params: {
        onProgress?: (percent: number) => void
      }): Promise<never> => {
        params.onProgress?.(42)
        const store: ReturnType<typeof useMedaskDoctorsChatStore> =
          useMedaskDoctorsChatStore()
        progressAtCallback.push(store.conversationDocuments[0]?.progress ?? -1)
        return apiConversationDocument() as never
      },
    )
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    expect(progressAtCallback).toEqual([42])
  })

  it('removeConversationDocument calls the api and drops the row for a ready document', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockResolvedValue(apiConversationDocument() as never)
    const removeSpy: Mock<
      (params: {
        conversationId: string
        conversationDocumentId: string
      }) => Promise<void>
    > = (chatApi.conversationDocuments.remove = vi.fn(
      chatApi.conversationDocuments.remove,
    )).mockResolvedValue(undefined)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    await store.removeConversationDocument({
      conversationId: 'conv-1',
      conversationDocumentId: 'doc-1',
    })

    expect(removeSpy).toHaveBeenCalledWith({
      conversationId: 'conv-1',
      conversationDocumentId: 'doc-1',
    })
    expect(store.conversationDocuments).toHaveLength(0)
  })

  it('removeConversationDocument drops a failed chip without calling the api', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockRejectedValue(new Error('boom'))
    const removeSpy: Mock<
      (params: {
        conversationId: string
        conversationDocumentId: string
      }) => Promise<void>
    > = (chatApi.conversationDocuments.remove = vi.fn(
      chatApi.conversationDocuments.remove,
    ))
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })
    const placeholderId: string = store.conversationDocuments[0]?.id ?? ''

    await store.removeConversationDocument({
      conversationId: 'conv-1',
      conversationDocumentId: placeholderId,
    })

    expect(removeSpy).not.toHaveBeenCalled()
    expect(store.conversationDocuments).toHaveLength(0)
  })

  it('removeConversationDocument also clears the id from pendingAttachmentIds', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.upload = vi.fn(
      chatApi.conversationDocuments.upload,
    )).mockResolvedValue(apiConversationDocument() as never)
    ;(chatApi.conversationDocuments.remove = vi.fn(
      chatApi.conversationDocuments.remove,
    )).mockResolvedValue(undefined)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.uploadConversationDocument({
      conversationId: 'conv-1',
      file: buildFile(),
      attachToComposer: true,
    })

    await store.removeConversationDocument({
      conversationId: 'conv-1',
      conversationDocumentId: 'doc-1',
    })

    expect(store.pendingAttachmentIds).toEqual([])
  })

  it('attachConversationDocument pushes the id once and ignores duplicates', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    store.attachConversationDocument({ conversationDocumentId: 'doc-1' })
    store.attachConversationDocument({ conversationDocumentId: 'doc-1' })

    expect(store.pendingAttachmentIds).toEqual(['doc-1'])
  })

  it('toggleDocumentsPanel flips isDocumentsPanelOpen', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    const initial: boolean = store.isDocumentsPanelOpen

    store.toggleDocumentsPanel()

    expect(store.isDocumentsPanelOpen).toBe(!initial)
  })

  it('keeps the panel closed after loading a zero-document conversation', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.list = vi.fn(
      chatApi.conversationDocuments.list,
    )).mockResolvedValue([] as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    await store.loadConversationDocuments({ conversationId: 'conv-1' })

    expect(store.isDocumentsPanelOpen).toBe(false)
  })

  it('does not override a manual panel open when documents load', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.list = vi.fn(
      chatApi.conversationDocuments.list,
    )).mockResolvedValue([apiConversationDocument()] as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    store.toggleDocumentsPanel()

    await store.loadConversationDocuments({ conversationId: 'conv-1' })

    expect(store.isDocumentsPanelOpen).toBe(true)
  })

  it('mapMessage hydrates attachedDocumentIds from structured_payload', async (): Promise<void> => {
    ;(chatApi.conversations.get = vi.fn(
      chatApi.conversations.get,
    )).mockResolvedValue(apiConversation())
    ;(chatApi.conversations.listMessages = vi.fn(
      chatApi.conversations.listMessages,
    )).mockResolvedValue([
      apiMessage({
        structured_payload: { conversation_document_ids: ['doc-9'] },
      }),
    ])
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    store.selectConversation({ conversationId: 'conv-1' })
    await store.loadConversation({ conversationId: 'conv-1' })

    expect(store.messages[0]?.attachedDocumentIds).toEqual(['doc-9'])
  })

  it('mapMessage defaults attachedDocumentIds to an empty array when structured_payload is null', async (): Promise<void> => {
    ;(chatApi.conversations.get = vi.fn(
      chatApi.conversations.get,
    )).mockResolvedValue(apiConversation())
    ;(chatApi.conversations.listMessages = vi.fn(
      chatApi.conversations.listMessages,
    )).mockResolvedValue([apiMessage({ structured_payload: null })])
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    store.selectConversation({ conversationId: 'conv-1' })
    await store.loadConversation({ conversationId: 'conv-1' })

    expect(store.messages[0]?.attachedDocumentIds).toEqual([])
  })

  it('documentsFor resolves ids to conversation documents and drops unknown ids', async (): Promise<void> => {
    ;(chatApi.conversationDocuments.list = vi.fn(
      chatApi.conversationDocuments.list,
    )).mockResolvedValue([apiConversationDocument()] as never)
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadConversationDocuments({ conversationId: 'conv-1' })

    const resolved: DoctorsConversationDocument[] = store.documentsFor({
      conversationDocumentIds: ['doc-1', 'doc-unknown'],
    })

    expect(resolved).toHaveLength(1)
    expect(resolved[0]?.id).toBe('doc-1')
  })

  it('documentsFor returns an empty array when the message has no attached ids', (): void => {
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()

    expect(store.documentsFor({ conversationDocumentIds: [] })).toEqual([])
  })
})

describe('history authority edge admission', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    chatApi = createChatApi()
    createChatTestStore({ api: chatApi })
  })
  afterEach((): void => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  it.each(['GET', 'messages'])(
    'admits no row on %s failure',
    async (failure: string): Promise<void> => {
      ;(chatApi.conversations.get = vi.fn(
        chatApi.conversations.get,
      )).mockResolvedValue(apiConversation())
      ;(chatApi.conversations.listMessages = vi.fn(
        chatApi.conversations.listMessages,
      )).mockResolvedValue([])
      if (failure === 'GET')
        vi.mocked(chatApi.conversations.get).mockRejectedValue(
          new Error('failed'),
        )
      else
        vi.mocked(chatApi.conversations.listMessages).mockRejectedValue(
          new Error('failed'),
        )
      const store: ReturnType<typeof useMedaskDoctorsChatStore> =
        useMedaskDoctorsChatStore()
      await expect(
        store.loadConversation({ conversationId: 'conv-1' }),
      ).rejects.toThrow('failed')
      expect(store.conversations).toEqual([])
      expect(store.isLoading).toBe(false)
    },
  )
  it('reads authority at publication and retains existing preview/patient fields', async (): Promise<void> => {
    stubSidebar()
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadSidebar()
    let publish!: (rows: MedaskDoctorsApiConversation[]) => void
    vi.mocked(chatApi.conversations.list).mockImplementationOnce(
      (): Promise<MedaskDoctorsApiConversation[]> =>
        new Promise(
          (
            resolve: (
              value:
                | MedaskDoctorsApiConversation[]
                | PromiseLike<MedaskDoctorsApiConversation[]>,
            ) => void,
          ): void => {
            publish = resolve
          },
        ),
    )
    const loading: Promise<void> = store.loadSidebar()
    store.conversations = [
      {
        ...store.conversations[0]!,
        createdAt: '2020-01-01T00:00:00Z',
        last_message_preview: 'Original preview',
        patient_id: 'synthetic-patient',
        is_patient_scoped: true,
      },
    ]
    publish([apiConversation({ created_at: null })])
    await loading
    expect(store.conversations[0]).toMatchObject({
      createdAt: '2020-01-01T00:00:00Z',
      last_message_preview: 'Original preview',
      patient_id: 'synthetic-patient',
      is_patient_scoped: true,
    })
  })
  it('keeps all message success/error/interruption and clear methods date-neutral', async (): Promise<void> => {
    stubSidebar()
    const store: ReturnType<typeof useMedaskDoctorsChatStore> =
      useMedaskDoctorsChatStore()
    await store.loadSidebar()
    const before: string = JSON.stringify(store.sortedConversations)
    await seedTitle({ store, title: 'Hypertension review' })
    for (const frame of [
      'event: control\ndata: {"type":"completed","data":{"response":"Synthetic answer"}}\n\n',
      'event: control\ndata: {"type":"error","code":"synthetic","message":"Synthetic error"}\n\n',
      '',
    ]) {
      const stream: ReturnType<typeof createScriptedChatStream> =
        createScriptedChatStream()
      vi.stubGlobal('fetch', async (): Promise<Response> => stream.response)
      if (frame) stream.sendFrame({ frame })
      stream.end()
      await store.askQuestion({
        conversationId: 'conv-1',
        question: 'Synthetic',
      })
    }
    store.clearActiveConversation()
    store.beginNewChatLifecycle()
    expect(JSON.stringify(store.sortedConversations)).toBe(before)
  })
})
