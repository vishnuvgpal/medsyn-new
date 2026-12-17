import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'

interface FakeResponseInit {
  ok: boolean
  status: number
  body: unknown
}

function fakeResponse({ ok, status, body }: FakeResponseInit): Response {
  return {
    ok,
    status,
    json: async (): Promise<unknown> => body,
  } as unknown as Response
}

function envelope(data: unknown): unknown {
  return { data, api_version: '1.0', errors: { msg: [], code: null } }
}

function errorEnvelope(message: string): unknown {
  return {
    data: {},
    api_version: '1.0',
    errors: { msg: [message], code: 'bad_request' },
  }
}

describe('medaskDoctorsApiClient', (): void => {
  beforeEach((): void => {
    localStorage.clear()
  })

  afterEach((): void => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('reaches the summary plugin only through the core plugin route (27.b)', async (): Promise<void> => {
    const fetchMock = vi.fn(async (): Promise<Response> =>
      fakeResponse({ ok: true, status: 200, body: envelope({ id: 's1', status: 'pending' }) }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await medaskDoctorsApiClient.summary.create('conv-1')
    await medaskDoctorsApiClient.summary.get('conv-1')

    const urls: string[] = fetchMock.mock.calls.map((call) => String((call as unknown[])[0]))
    expect(urls[0]).toContain('/api/v1/plugins/summary/conversations/conv-1/summary')
    expect(urls[1]).toContain('/api/v1/plugins/summary/conversations/conv-1/summary')
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].method).toBe('POST')
  })

  it('stores tokens on login and unwraps the envelope data', async (): Promise<void> => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (): Promise<Response> =>
        fakeResponse({
          ok: true,
          status: 200,
          body: envelope({ access_token: 'a', refresh_token: 'r' }),
        }),
      ),
    )

    const pair = await medaskDoctorsApiClient.auth.login({
      email: 'a@b.com',
      password: 'pass-12345678',
    })

    expect(pair.access_token).toBe('a')
    expect(medaskDoctorsApiClient.hasTokens()).toBe(true)
  })

  it('posts the Google credential to /auth/google and stores the access token', async (): Promise<void> => {
    const fetchMock = vi.fn(async (): Promise<Response> =>
      fakeResponse({
        ok: true,
        status: 200,
        body: envelope({ outcome: 'authenticated', access_token: 'g', refresh_token: 'r' }),
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const pair = await medaskDoctorsApiClient.auth.google({ credential: 'google-id-token' })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/api/v1/auth/google')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ credential: 'google-id-token' })
    expect(pair).toMatchObject({ outcome: 'authenticated', access_token: 'g' })
    expect(medaskDoctorsApiClient.hasTokens()).toBe(true)
  })

  it('throws the backend error message on a non-2xx response', async (): Promise<void> => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (): Promise<Response> =>
        fakeResponse({
          ok: false,
          status: 400,
          body: errorEnvelope('That code is invalid.'),
        }),
      ),
    )

    await expect(medaskDoctorsApiClient.access.redeem({ access_code: 'NOPE' })).rejects.toThrow(
      'That code is invalid.',
    )
  })

  it('refreshes the access token once on a 401 and retries the request', async (): Promise<void> => {
    medaskDoctorsApiClient.storeTokens({
      access_token: 'stale',
      refresh_token: 'r',
    })

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        fakeResponse({
          ok: false,
          status: 401,
          body: errorEnvelope('expired'),
        }),
      )
      .mockResolvedValueOnce(
        fakeResponse({
          ok: true,
          status: 200,
          body: envelope({ access_token: 'fresh', refresh_token: 'r2' }),
        }),
      )
      .mockResolvedValueOnce(fakeResponse({ ok: true, status: 200, body: envelope([]) }))
    vi.stubGlobal('fetch', fetchMock)

    const conversations = await medaskDoctorsApiClient.conversations.list({})

    expect(conversations).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('returns the items array from a search response', async (): Promise<void> => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (): Promise<Response> =>
        fakeResponse({
          ok: true,
          status: 200,
          body: envelope({
            items: [{ type: 'chat', id: 'c1', title: 'Hypertension', meta: 'Today' }],
          }),
        }),
      ),
    )

    const results = await medaskDoctorsApiClient.search({ query: 'hyper' })

    expect(results).toHaveLength(1)
    expect(results[0]?.title).toBe('Hypertension')
  })

  it('clears tokens explicitly', (): void => {
    medaskDoctorsApiClient.storeTokens({
      access_token: 'a',
      refresh_token: 'r',
    })
    expect(medaskDoctorsApiClient.hasTokens()).toBe(true)

    medaskDoctorsApiClient.clearTokens()
    expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
  })

  it('posts a raw reset token to the verification endpoint without retry', async (): Promise<void> => {
    const fetchMock = vi.fn(async (): Promise<Response> =>
      fakeResponse({ ok: true, status: 200, body: envelope({ valid: true }) }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      medaskDoctorsApiClient.auth.verifyPasswordResetToken({
        token: 'opaque-token',
      }),
    ).resolves.toEqual({ valid: true })

    expect(String((fetchMock.mock.calls as unknown[][])[0]?.[0])).toContain(
      '/auth/forgot-password-verifications',
    )
    expect((fetchMock.mock.calls as unknown[][])[0]?.[1]).toMatchObject({
      method: 'POST',
    })
  })

  it('maps password confirmation only at the reset API boundary', async (): Promise<void> => {
    const fetchMock = vi.fn(async (): Promise<Response> =>
      fakeResponse({
        ok: true,
        status: 200,
        body: envelope({ message: 'done' }),
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await medaskDoctorsApiClient.auth.resetPassword({
      token: 'opaque-token',
      password: 'pass-12345678',
      passwordConfirmation: 'pass-12345678',
    })

    expect(String((fetchMock.mock.calls as unknown[][])[0]?.[0])).toContain('/auth/password-resets')
    expect(
      JSON.parse(String(((fetchMock.mock.calls as unknown[][])[0]?.[1] as RequestInit).body)),
    ).toEqual({
      token: 'opaque-token',
      password: 'pass-12345678',
      password_confirmation: 'pass-12345678',
    })
  })
})

function apiConversationDocument(overrides: Record<string, unknown> = {}): Record<string, unknown> {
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

class FakeXMLHttpRequest {
  static instances: FakeXMLHttpRequest[] = []
  static statuses: number[] = []
  sentBodies: unknown[] = []
  status = 0
  responseText = ''
  withCredentials = false
  upload: {
    onprogress:
      ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null
  } = {
    onprogress: null,
  }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  open(): void {}
  setRequestHeader(): void {}
  send(body: unknown): void {
    this.sentBodies.push(body)
    const status: number = FakeXMLHttpRequest.statuses.shift() ?? 201
    this.status = status
    this.responseText =
      status === 201
        ? JSON.stringify(envelope(apiConversationDocument()))
        : status === 400
          ? JSON.stringify(errorEnvelope('Unsupported file type'))
          : status === 502
            ? '<html>Bad Gateway</html>'
            : ''
    this.onload?.()
  }
}

describe('conversationDocuments', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    FakeXMLHttpRequest.instances = []
    FakeXMLHttpRequest.statuses = []
    const OriginalXHR: typeof XMLHttpRequest = globalThis.XMLHttpRequest
    vi.stubGlobal('XMLHttpRequest', function (this: FakeXMLHttpRequest): FakeXMLHttpRequest {
      const instance: FakeXMLHttpRequest = new FakeXMLHttpRequest()
      FakeXMLHttpRequest.instances.push(instance)
      return instance
    } as unknown as typeof XMLHttpRequest)
    void OriginalXHR
  })

  afterEach((): void => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('lists documents for a conversation from the envelope data', async (): Promise<void> => {
    const fetchMock = vi.fn(async (): Promise<Response> =>
      fakeResponse({
        ok: true,
        status: 200,
        body: envelope([apiConversationDocument()]),
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const documents = await medaskDoctorsApiClient.conversationDocuments.list({
      conversationId: 'conv-1',
    })

    expect(documents).toHaveLength(1)
    expect(documents[0]?.document_name).toBe('discharge summary.pdf')
    expect(String((fetchMock.mock.calls as unknown[][])[0]?.[0])).toContain(
      '/conversations/conv-1/documents',
    )
  })

  it('removes a document with a DELETE request', async (): Promise<void> => {
    const fetchMock = vi.fn(async (): Promise<Response> =>
      fakeResponse({
        ok: true,
        status: 200,
        body: envelope({ conversation_document_id: 'doc-1' }),
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await medaskDoctorsApiClient.conversationDocuments.remove({
      conversationId: 'conv-1',
      conversationDocumentId: 'doc-1',
    })

    const removeCall: unknown[] | undefined = (fetchMock.mock.calls as unknown[][])[0]
    expect(String(removeCall?.[0])).toContain('/conversations/conv-1/documents/doc-1')
    expect((removeCall?.[1] as RequestInit).method).toBe('DELETE')
  })

  it('resolves with the created document when the upload XHR returns 201', async (): Promise<void> => {
    FakeXMLHttpRequest.statuses = [201]
    const file: File = new File([new Uint8Array(8)], 'report.pdf', {
      type: 'application/pdf',
    })

    const created = await medaskDoctorsApiClient.conversationDocuments.upload({
      conversationId: 'conv-1',
      file,
    })

    expect(created.id).toBe('doc-1')
    expect(created.document_name).toBe('discharge summary.pdf')
  })

  it('rejects with the envelope error message when the upload XHR returns 400', async (): Promise<void> => {
    FakeXMLHttpRequest.statuses = [400]
    const file: File = new File([new Uint8Array(8)], 'report.exe')

    await expect(
      medaskDoctorsApiClient.conversationDocuments.upload({
        conversationId: 'conv-1',
        file,
      }),
    ).rejects.toThrow('Unsupported file type')
  })

  it('rejects with the status code when the upload response is not JSON', async (): Promise<void> => {
    FakeXMLHttpRequest.statuses = [502]
    const file: File = new File([new Uint8Array(8)], 'report.pdf')

    await expect(
      medaskDoctorsApiClient.conversationDocuments.upload({
        conversationId: 'conv-1',
        file,
      }),
    ).rejects.toThrow('Upload failed — unexpected response (502)')
  })

  it('reports upload progress as a rounded percentage', async (): Promise<void> => {
    FakeXMLHttpRequest.statuses = [201]
    const file: File = new File([new Uint8Array(8)], 'report.pdf')
    const progresses: number[] = []

    const uploadPromise: Promise<unknown> = medaskDoctorsApiClient.conversationDocuments.upload({
      conversationId: 'conv-1',
      file,
      onProgress: (percent: number): void => {
        progresses.push(percent)
      },
    })
    const xhr: FakeXMLHttpRequest = FakeXMLHttpRequest.instances[0] as FakeXMLHttpRequest
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 42, total: 100 })
    await uploadPromise

    expect(progresses).toEqual([42])
  })

  it('refreshes the tokens and retries once when the upload XHR returns 401', async (): Promise<void> => {
    FakeXMLHttpRequest.statuses = [401, 201]
    vi.stubGlobal(
      'fetch',
      vi.fn(async (): Promise<Response> =>
        fakeResponse({
          ok: true,
          status: 200,
          body: envelope({ access_token: 'fresh', refresh_token: 'r' }),
        }),
      ),
    )
    const file: File = new File([new Uint8Array(8)], 'report.pdf')

    await medaskDoctorsApiClient.conversationDocuments.upload({
      conversationId: 'conv-1',
      file,
    })

    expect(FakeXMLHttpRequest.instances).toHaveLength(2)
    const first: FakeXMLHttpRequest = FakeXMLHttpRequest.instances[0] as FakeXMLHttpRequest
    const second: FakeXMLHttpRequest = FakeXMLHttpRequest.instances[1] as FakeXMLHttpRequest
    expect(first.sentBodies[0]).not.toBe(second.sentBodies[0])
  })

  it('resolves with the created document when the retried upload succeeds', async (): Promise<void> => {
    FakeXMLHttpRequest.statuses = [401, 201]
    vi.stubGlobal(
      'fetch',
      vi.fn(async (): Promise<Response> =>
        fakeResponse({
          ok: true,
          status: 200,
          body: envelope({ access_token: 'fresh', refresh_token: 'r' }),
        }),
      ),
    )
    const file: File = new File([new Uint8Array(8)], 'report.pdf')

    const created = await medaskDoctorsApiClient.conversationDocuments.upload({
      conversationId: 'conv-1',
      file,
    })

    expect(created.id).toBe('doc-1')
  })

  it('rejects without retrying a second time when the retried upload also returns 401', async (): Promise<void> => {
    FakeXMLHttpRequest.statuses = [401, 401]
    const fetchMock = vi.fn(async (): Promise<Response> =>
      fakeResponse({
        ok: true,
        status: 200,
        body: envelope({ access_token: 'fresh', refresh_token: 'r' }),
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const file: File = new File([new Uint8Array(8)], 'report.pdf')

    await expect(
      medaskDoctorsApiClient.conversationDocuments.upload({
        conversationId: 'conv-1',
        file,
      }),
    ).rejects.toThrow('Upload unauthorized')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(FakeXMLHttpRequest.instances).toHaveLength(2)
  })
})

describe('conversation wire creation preservation', (): void => {
  afterEach((): void => {
    medaskDoctorsApiClient.clearTokens()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  it.each([null, '2026-06-28T10:00:00.123456+00:00'])(
    'retains raw %s through list/GET/POST/PATCH with distinct identities',
    async (createdAt: string | null): Promise<void> => {
      medaskDoctorsApiClient.storeTokens({
        access_token: 'synthetic',
        refresh_token: 'ignored',
      })
      const conversation = {
        id: 'get-id',
        doctor_id: 'synthetic',
        lattice_conversation_id: null,
        title: 'Synthetic',
        created_at: createdAt,
        updated_at: null,
      }
      const fetchMock = vi.fn(
        async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
          const url: string = String(input)
          const data: unknown =
            init?.method === 'POST'
              ? {
                  conversation_id: 'post-id',
                  lattice_conversation_id: null,
                  title: 'Synthetic',
                  created_at: createdAt,
                }
              : url.includes('?')
                ? [conversation]
                : conversation
          return new Response(JSON.stringify(envelope(data)), {
            headers: { 'Content-Type': 'application/json' },
          })
        },
      )
      vi.stubGlobal('fetch', fetchMock)
      expect(
        (
          await medaskDoctorsApiClient.conversations.list({
            page: 2,
            per_page: 50,
          })
        )[0]?.created_at,
      ).toBe(createdAt)
      expect(fetchMock.mock.calls[0]?.[0]).toBe('/md/api/v1/conversations?page=2&per_page=50')
      expect((await medaskDoctorsApiClient.conversations.get('get-id')).created_at).toBe(createdAt)
      const created = await medaskDoctorsApiClient.conversations.create({
        title: 'Synthetic',
      })
      expect(created).toMatchObject({
        conversation_id: 'post-id',
        created_at: createdAt,
      })
      expect(
        (
          await medaskDoctorsApiClient.conversations.rename({
            conversationId: 'get-id',
            title: 'Renamed',
          })
        ).created_at,
      ).toBe(createdAt)
    },
  )
})

describe('Google outcome boundary', (): void => {
  beforeEach((): void => { medaskDoctorsApiClient.clearTokens() })
  afterEach((): void => { vi.unstubAllGlobals(); medaskDoctorsApiClient.clearTokens() })
  it.each([
    null, {}, { outcome: 'unknown' }, { outcome: 'authenticated' },
    { outcome: 'authenticated', access_token: 'a', refresh_token: '' },
    { outcome: 'authenticated', access_token: 'a', refresh_token: 'r', email: 'private' },
    { outcome: 'password_required', email: '' },
    { outcome: 'password_required', email: 'a@b.test', access_token: 'a' },
    { outcome: 'link_confirmation_required', email: 'a@b.test', refresh_token: null },
  ])('rejects malformed Google result %j without token publication', async (data: unknown): Promise<void> => {
    const fetchBoundary = vi.fn(async (): Promise<Response> => new Response(JSON.stringify(envelope(data))))
    vi.stubGlobal('fetch', fetchBoundary)
    await expect(medaskDoctorsApiClient.auth.google({ credential: 'synthetic' })).rejects.toThrow('Malformed MedAsk API response.')
    expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
    expect(fetchBoundary).toHaveBeenCalledTimes(1)
  })
  it.each(['password', 'link'])('rejects a pending result from completion %s', async (kind: string): Promise<void> => {
    vi.stubGlobal('fetch', async (): Promise<Response> => new Response(JSON.stringify(envelope({ outcome: 'password_required', email: 'a@b.test' }))))
    const completion: Promise<unknown> = kind === 'password'
      ? medaskDoctorsApiClient.auth.setGooglePassword({ credential: 'synthetic', password: 'password', passwordConfirmation: 'password' })
      : medaskDoctorsApiClient.auth.linkGoogle({ credential: 'synthetic', password: 'password' })
    await expect(completion).rejects.toThrow('Malformed MedAsk API response.')
    expect(medaskDoctorsApiClient.hasTokens()).toBe(false)
  })
})
