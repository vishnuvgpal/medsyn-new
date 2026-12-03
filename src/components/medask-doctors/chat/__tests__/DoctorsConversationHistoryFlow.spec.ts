import type { DoctorsConversationSummary } from '@/types/medaskDoctors'
import type { DOMWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import type { Router } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { MEDASK_DOCTORS_STARTER_PROMPTS } from '@/lib/medaskDoctorsReferenceData'
import type { MedaskDoctorsApiConversation } from '@/types/medaskDoctors'
import DoctorChatEmptyView from '@/views/medask-doctors/DoctorChatEmptyView.vue'
import DoctorChatActiveView from '@/views/medask-doctors/DoctorChatActiveView.vue'

/** Build synthetic server conversation fixtures with local-calendar creation. */
function conversation(options: {
  readonly id: string
  readonly day: number | null
}): MedaskDoctorsApiConversation {
  return {
    id: options.id,
    doctor_id: 'synthetic-doctor',
    lattice_conversation_id: null,
    title: options.id,
    created_at:
      options.day === null
        ? null
        : new Date(2027, 0, options.day, 12).toISOString(),
    updated_at: '2030-01-01T00:00:00Z',
  }
}
/** Return real JSON envelopes at the external fetch boundary. */
function json(data: unknown): Response {
  return new Response(
    JSON.stringify({
      data,
      api_version: '1.0',
      errors: { msg: [], code: null },
    }),
    { headers: { 'Content-Type': 'application/json' } },
  )
}
/** Return the real named-SSE protocol in a finite ReadableStream, never a mocked composable. */
function stream(): Response {
  const completedFrames: string =
    'event: status\ndata: {"type":"status","message":"Synthetic research"}\n\nevent: delta\ndata: {"type":"delta","text":"Synthetic answer"}\n\nevent: control\ndata: {"type":"completed","data":{"response":"Synthetic answer","medask_assistant_message_id":"answer-1"}}\n\nevent: control\ndata: {"type":"done","request_id":"synthetic"}\n\n'
  const frames: string =
    streamMode === 'completed'
      ? completedFrames
      : streamMode === 'error'
        ? 'event: control\ndata: {"type":"error","message":"Synthetic failure","request_id":"synthetic"}\n\n'
        : 'event: delta\ndata: {"type":"delta","text":"Partial synthetic"}\n\n'
  return new Response(
    new ReadableStream<Uint8Array>({
      start(
        controller: ReadableStreamDefaultController<
          Uint8Array<ArrayBufferLike>
        >,
      ): void {
        controller.enqueue(new TextEncoder().encode(frames))
        controller.close()
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  )
}
let wrapper: VueWrapper | null = null
let router: Router
let serverConversations: MedaskDoctorsApiConversation[]
let requests: string[]
let streamBodies: unknown[]
let streamMode: string
let unexpected: string[]
let posts: number
let finishUpload: (() => void) | null = null

/** Simulate only XHR's external multipart boundary; actual coordinator/client/store still run. */
class SyntheticUploadRequest {
  withCredentials: boolean = false
  status: number = 200
  responseText: string = ''
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
    onprogress: null,
  }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  private url: string = ''
  /** Capture existing upload transport routing without network access. */
  open(method: string, url: string): void {
    expect(method).toBe('POST')
    this.url = url
  }
  /** Require synthetic bearer auth at the XHR boundary. */
  setRequestHeader(key: string, value: string): void {
    expect({ key, value }).toEqual({
      key: 'Authorization',
      value: 'Bearer synthetic-token',
    })
  }
  /** Hold completion so the real upload gate/route handoff can be observed. */
  send(body: FormData): void {
    expect(body).toBeInstanceOf(FormData)
    expect(body.get('file')).toBeInstanceOf(File)
    expect(router.currentRoute.value.path).toBe('/chat/created-1')
    expect(this.url).toBe('/md/api/v1/conversations/created-1/documents')
    requests.push(`XHR POST ${this.url}`)
    finishUpload = (): void => {
      this.responseText = JSON.stringify({
        data: {
          id: 'synthetic-doc',
          conversation_id: 'created-1',
          document_name: 'synthetic.txt',
          document_type: 'text/plain',
          document_size_in_mb: 0.001,
          document_size_in_bytes: 9,
          created_at: '2027-01-03T00:00:00Z',
          updated_at: null,
        },
        api_version: '1.0',
        errors: { msg: [], code: null },
      })
      this.onload?.()
    }
  }
}

/** Serve only synthetic known routes; unexpected requests reject and are recorded. */
interface TransportOptions {
  readonly input: RequestInfo | URL
  readonly init?: RequestInit
}
async function transport({ input, init }: TransportOptions): Promise<Response> {
  const url: URL = new URL(String(input), 'http://localhost')
  const method: string = init?.method ?? 'GET'
  requests.push(`${method} ${url.pathname}${url.search}`)
  expect(new Headers(init?.headers).get('Authorization')).toBe(
    'Bearer synthetic-token',
  )
  if (url.pathname.endsWith('/doctors/me/usage'))
    return json({ used_percentage: 12, resets_at_label: 'Synthetic reset' })
  if (url.pathname.endsWith('/doctors/me/sidebar-summary'))
    return json({
      doctor_name: 'Synthetic Doctor',
      specialty_label: 'Synthetic',
      location_label: 'IN',
      initials: 'SD',
    })
  if (url.pathname === '/md/api/v1/conversations' && method === 'GET') {
    const page: number = Number(url.searchParams.get('page'))
    expect(url.searchParams.get('per_page')).toBe('50')
    return json(serverConversations.slice((page - 1) * 50, page * 50))
  }
  if (url.pathname === '/md/api/v1/conversations' && method === 'POST') {
    posts += 1
    const body: unknown = JSON.parse(String(init?.body))
    const title: string | null =
      typeof body === 'object' &&
      body !== null &&
      'title' in body &&
      typeof body.title === 'string'
        ? body.title
        : null
    const created: MedaskDoctorsApiConversation = {
      ...conversation({ id: `created-${posts}`, day: 3 }),
      title,
    }
    serverConversations.push(created)
    return json({
      conversation_id: created.id,
      lattice_conversation_id: null,
      title,
      created_at: created.created_at,
    })
  }
  const id: string = url.pathname.split('/')[5] ?? ''
  const row: MedaskDoctorsApiConversation | undefined =
    serverConversations.find(
      (candidate: MedaskDoctorsApiConversation): boolean => candidate.id === id,
    )
  if (row && url.pathname.endsWith('/chat/stream')) {
    streamBodies.push(JSON.parse(String(init?.body)))
    return stream()
  }
  if (row && url.pathname.endsWith('/messages')) return json([])
  if (row && url.pathname.endsWith('/documents')) return json([])
  if (row && method === 'PATCH') {
    const body: unknown = JSON.parse(String(init?.body))
    if (
      typeof body !== 'object' ||
      body === null ||
      !('title' in body) ||
      typeof body.title !== 'string'
    )
      throw new Error('Invalid synthetic rename')
    row.title = body.title
    return json({
      ...row,
      created_at: null,
      updated_at: '2031-01-01T00:00:00Z',
    })
  }
  if (row && method === 'GET') return json(row)
  unexpected.push(`${method} ${url}`)
  throw new Error(`Unexpected request ${method} ${url}`)
}

/** Mount actual routed views, shell/sidebar/row/client/store/stream; only transport is substituted. */
async function mountFlow(): Promise<void> {
  router = createRouter({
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
  await router.push('/chat')
  await router.isReady()
  const host: ReturnType<typeof defineComponent> = defineComponent({
    setup(): () => ReturnType<typeof h> {
      return (): ReturnType<typeof h> => h(RouterView)
    },
  })
  wrapper = mount(host, { global: { plugins: [router] } })
  await flushPromises()
}
/** Read displayed creation placement without conflating hidden metadata and visible copy. */
function placement(): string[] {
  if (wrapper === null) throw new Error('Flow is not mounted')
  return wrapper.findAll('.doctors-sidebar-history-group').map(
    (section: DOMWrapper<Element>): string =>
      `${section.find('h2').text()}:${section
        .findAll('.doctors-sidebar-chat-title')
        .map((title: DOMWrapper<Element>): string => title.text())
        .join(',')}`,
  )
}

/** Submit through the actual composer DOM. */
async function send(question: string): Promise<void> {
  if (wrapper === null) throw new Error('Flow is not mounted')
  await wrapper.find('textarea').setValue(question)
  await wrapper.find('.doctors-composer-send').trigger('click')
  await flushPromises()
}

describe('creation history real frontend boundary flow', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    setActivePinia(createPinia())
    useMedaskDoctorsChatStore().openChatAccess()
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date(2027, 0, 3, 12))
    serverConversations = Array.from(
      { length: 50 },
      (_value: unknown, index: number): MedaskDoctorsApiConversation =>
        conversation({ id: `filler-${index}`, day: -30 }),
    )
    serverConversations.push(
      conversation({ id: 'conv-today', day: 3 }),
      conversation({ id: 'conv-one', day: 2 }),
      conversation({ id: 'conv-seven', day: -4 }),
      conversation({ id: 'conv-eight', day: -5 }),
      conversation({ id: 'conv-unknown', day: null }),
    )
    requests = []
    streamBodies = []
    posts = 0
    finishUpload = null
    streamMode = 'completed'
    unexpected = []
    medaskDoctorsApiClient.storeTokens({
      access_token: 'synthetic-token',
      refresh_token: 'ignored',
    })
    const auth: ReturnType<typeof useMedaskDoctorsAuthStore> =
      useMedaskDoctorsAuthStore()
    auth.session = { id: 'synthetic-session', expires_at: '' }
    auth.isHydrated = true
    auth.starterPrompts = MEDASK_DOCTORS_STARTER_PROMPTS
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
        transport({ input, init }),
      ),
    )
  })
  afterEach((): void => {
    expect(unexpected).toEqual([])
    wrapper?.unmount()
    wrapper = null
    medaskDoctorsApiClient.clearTokens()
    localStorage.clear()
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  it('loads >50, renames/reopens/sends through real view and preserves creation placement', async (): Promise<void> => {
    await mountFlow()
    expect(wrapper?.findAll('.doctors-sidebar-chat-item')).toHaveLength(55)
    expect(placement()[0]).toBe('Today:conv-today')
    expect(placement()[1]).toBe('This week:conv-one,conv-seven')
    const before: string[] = placement()
    let row: DOMWrapper<Element> = wrapper!
      .findAll('.doctors-sidebar-chat-item')
      .find((candidate: DOMWrapper<Element>): boolean =>
        candidate.text().includes('conv-eight'),
      )!
    await row.find('.doctors-sidebar-chat-link').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/chat/conv-eight')
    row = wrapper!
      .findAll('.doctors-sidebar-chat-item')
      .find((candidate: DOMWrapper<Element>): boolean =>
        candidate.text().includes('conv-eight'),
      )!
    await row.find('[aria-label="Chat options"]').trigger('click')
    await row.find('.doctors-sidebar-chat-menu-item').trigger('click')
    await row.find('input').setValue('Renamed synthetic')
    await row.find('input').trigger('keydown.enter')
    await flushPromises()
    expect(placement()).toEqual(
      before.map((section: string): string =>
        section.replace('conv-eight', 'Renamed synthetic'),
      ),
    )
    const createdAt: string | null | undefined =
      useMedaskDoctorsChatStore().conversations.find(
        (candidate: DoctorsConversationSummary): boolean =>
          candidate.id === 'conv-eight',
      )?.createdAt
    await send('Synthetic follow-up')
    expect(wrapper?.text()).toContain('Synthetic answer')
    expect(streamBodies).toHaveLength(1)
    expect(
      useMedaskDoctorsChatStore().conversations.find(
        (candidate: DoctorsConversationSummary): boolean =>
          candidate.id === 'conv-eight',
      )?.createdAt,
    ).toBe(createdAt)
    await router.push('/chat/conv-one')
    await flushPromises()
    await router.push('/chat/conv-eight')
    await flushPromises()
    expect(placement()).toEqual(
      before.map((section: string): string =>
        section.replace('conv-eight', 'Renamed synthetic'),
      ),
    )
  })
  it.each(['question', 'prompt'])(
    'creates %s through actual empty view and routed first-message stream',
    async (gesture: string): Promise<void> => {
      await mountFlow()
      if (gesture === 'question') await send('Question-first synthetic')
      else {
        await wrapper!.find('.doctors-starter-card').trigger('click')
        await flushPromises()
      }
      expect(posts).toBe(1)
      expect(router.currentRoute.value.path).toBe('/chat/created-1')
      expect(streamBodies).toHaveLength(1)
      expect(
        useMedaskDoctorsChatStore().conversations.filter(
          (candidate: DoctorsConversationSummary): boolean =>
            candidate.id === 'created-1',
        ),
      ).toHaveLength(1)
      expect(wrapper?.text()).toContain('Synthetic answer')
    },
  )
  it.each(['error', 'interrupted'])(
    'keeps history placement through actual named stream %s terminal',
    async (terminal: string): Promise<void> => {
      streamMode = terminal
      await mountFlow()
      await router.push('/chat/conv-eight')
      await flushPromises()
      const before: string[] = placement()
      await send('Synthetic terminal question')
      expect(useMedaskDoctorsChatStore().messages.slice(-1)[0]?.status).toBe(
        terminal === 'error' ? 'failed' : 'interrupted',
      )
      expect(placement()).toEqual(before)
    },
  )

  it('creates upload-first through actual coordinator, route handoff and settled attachment/title backfill', async (): Promise<void> => {
    vi.stubGlobal('XMLHttpRequest', SyntheticUploadRequest)
    await mountFlow()
    const fileInput: DOMWrapper<Element> = wrapper!.find(
      '.doctors-composer-file-input',
    )
    Object.defineProperty(fileInput.element, 'files', {
      configurable: true,
      value: [new File(['synthetic'], 'synthetic.txt', { type: 'text/plain' })],
    })
    await fileInput.trigger('change')
    await flushPromises()
    expect(posts).toBe(1)
    expect(router.currentRoute.value.path).toBe('/chat/created-1')
    expect(useMedaskDoctorsChatStore().hasUploadsInFlight).toBe(true)
    expect(
      wrapper!.find('.doctors-composer-send').attributes('disabled'),
    ).toBeDefined()
    expect(streamBodies).toHaveLength(0)
    const rawCreation: string | null | undefined =
      useMedaskDoctorsChatStore().conversations.find(
        (row: DoctorsConversationSummary): boolean => row.id === 'created-1',
      )?.createdAt
    if (finishUpload === null)
      throw new Error('Upload did not reach XHR boundary')
    finishUpload()
    await flushPromises()
    expect(useMedaskDoctorsChatStore().hasUploadsInFlight).toBe(false)
    await send('Upload-first synthetic question')
    expect(streamBodies).toEqual([
      expect.objectContaining({ conversation_document_ids: ['synthetic-doc'] }),
    ])
    expect(
      useMedaskDoctorsChatStore().conversations.find(
        (row: DoctorsConversationSummary): boolean => row.id === 'created-1',
      ),
    ).toMatchObject({
      title: 'Upload-first synthetic question',
      createdAt: rawCreation,
    })
    expect(wrapper?.text()).toContain('Synthetic answer')
  })

  it('ages actual sidebar locally at midnight without transport', async (): Promise<void> => {
    await mountFlow()
    await vi.advanceTimersByTimeAsync(3_000)
    const requestCount: number = requests.length
    await vi.advanceTimersByTimeAsync(12 * 60 * 60 * 1000 - 3_000)
    await flushPromises()
    expect(placement()[0]).toBe('This week:conv-today,conv-one')
    expect(requests).toHaveLength(requestCount)
  })
})
