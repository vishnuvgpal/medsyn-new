import { MEDASK_API_BASE_URL } from '@/lib/medaskDoctorsFlags'
import type {
  GoogleSignInResult,
  DoctorBootstrapResponse,
  DoctorSidebarSummary,
  DoctorsSearchResult,
  DoctorsUsageSnapshot,
  MedaskDoctorsApiAccessGrant,
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiConversationDocument,
  MedaskDoctorsApiCreatedConversation,
  MedaskDoctorsApiMessage,
  MedaskDoctorsApiProfile,
  MedaskDoctorsApiTokenPair,
} from '@/types/medaskDoctors'
import type {
  DoctorsPatient,
  DoctorsPatientForm,
  DoctorsPatientReport,
  DoctorsPatientVisit,
  DoctorsPatientVisitForm,
} from '@/types/medaskDoctorsPatients'
import type { DoctorsClinicalSummary } from '@/types/medaskDoctors'

// Access token lives in module memory only — never in localStorage or sessionStorage.
// The refresh token is stored exclusively in the HttpOnly cookie set by the backend.
let _memoryAccessToken: string | null = null

const API_PREFIX: string = '/api/v1'

/** Options for the generic {@link request} helper (options-object form). */
interface RequestOptions {
  readonly path: string
  readonly options?: RequestInit
  readonly retry?: boolean
}

/** Profile update payload accepted by `PUT /profile`. */
interface UpdateProfileBody {
  readonly full_name?: string
  readonly primary_specialty_code?: string
  readonly country_code?: string
  readonly phone_number?: string
  readonly years_in_practice_bucket?: string
  readonly practice_setting?: string
  readonly medical_registration_number?: string
}

/** Preserve backend error identity without changing existing Error consumers. */
export class MedaskDoctorsApiError extends Error {
  readonly status: number
  readonly code: string | null

  constructor(params: { message: string; status: number; code: string | null }) {
    super(params.message)
    this.name = 'MedaskDoctorsApiError'
    this.status = params.status
    this.code = params.code
  }
}

/** Reject mixed, incomplete, or unknown outcomes before publishing any token. */
function parseGoogleResult(raw: unknown): GoogleSignInResult {
  if (!isRecord(raw)) throw new Error('Malformed MedAsk API response.')
  const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
  if (raw.outcome === 'authenticated' && nonempty(raw.access_token) && nonempty(raw.refresh_token)
    && Object.keys(raw).every((key: string): boolean => ['outcome', 'access_token', 'refresh_token'].includes(key))) {
    return { outcome: raw.outcome, access_token: raw.access_token, refresh_token: raw.refresh_token }
  }
  if ((raw.outcome === 'password_required' || raw.outcome === 'link_confirmation_required') && nonempty(raw.email)
    && Object.keys(raw).every((key: string): boolean => ['outcome', 'email'].includes(key))) {
    return { outcome: raw.outcome, email: raw.email }
  }
  throw new Error('Malformed MedAsk API response.')
}

/** Exact wire bodies for classification, first-password completion and linking. */
type GoogleRequestBody =
  | { readonly credential: string; readonly password?: never; readonly password_confirmation?: never }
  | { readonly credential: string; readonly password: string; readonly password_confirmation: string }
  | { readonly credential: string; readonly password: string; readonly password_confirmation?: never }

/** Google transport inputs; completion endpoints require an authenticated result. */
interface GoogleRequestOptions {
  readonly path: string
  readonly body: GoogleRequestBody
  readonly completion?: boolean
  readonly signal?: AbortSignal
}

/** Own validation and token publication for every Google endpoint, without retries. */
async function googleRequest(params: GoogleRequestOptions): Promise<GoogleSignInResult> {
  const raw: unknown = await request<unknown>({ path: params.path,
    options: { method: 'POST', body: JSON.stringify(params.body), signal: params.signal }, retry: false })
  params.signal?.throwIfAborted()
  const result: GoogleSignInResult = parseGoogleResult(raw)
  if (params.completion && result.outcome !== 'authenticated') throw new Error('Malformed MedAsk API response.')
  if (result.outcome === 'authenticated') writeAccessToken(result.access_token)
  return result
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function writeAccessToken(token: string): void {
  _memoryAccessToken = token
}

function clearAccessToken(): void {
  _memoryAccessToken = null
}

// Called when a signed-in request is refused and the session cannot be renewed.
const sessionExpiredListeners: Set<() => void> = new Set<() => void>()

function notifySessionExpired(): void {
  sessionExpiredListeners.forEach((listener: () => void): void => listener())
}

function buildAuthHeaders(): Record<string, string> {
  if (!_memoryAccessToken) {
    return {}
  }
  return { Authorization: `Bearer ${_memoryAccessToken}` }
}

/**
 * Extract the human-readable error message from a (possibly malformed) API
 * envelope without trusting its shape.
 *
 * @param raw - The parsed-but-unvalidated response body.
 * @returns The first error message when present, otherwise null.
 */
function extractEnvelopeError(raw: unknown): string | null {
  if (!isRecord(raw) || !isRecord(raw.errors)) {
    return null
  }
  const messages: unknown = raw.errors.msg
  if (Array.isArray(messages) && typeof messages[0] === 'string') {
    return messages[0]
  }
  return null
}

/**
 * Validate that an unvalidated response body is a success envelope and return
 * its `data` payload typed as `T` (the typed-boundary contract).
 *
 * @param raw - The parsed-but-unvalidated response body.
 * @returns The envelope's `data` payload.
 * @throws Error when the body is not a well-formed envelope.
 */
function extractEnvelopeData<T>(raw: unknown): T {
  if (!isRecord(raw) || !('data' in raw)) {
    throw new Error('Malformed MedAsk API response.')
  }
  return raw.data as T
}

/**
 * Attempt to refresh the access token by submitting the HttpOnly refresh cookie.
 * On success, the new access token is stored in module memory.
 *
 * No request body is sent — the browser attaches the cookie automatically
 * because `credentials: 'include'` is set.
 *
 * @returns `true` when the refresh succeeded, `false` otherwise.
 */
async function refreshTokens(): Promise<boolean> {
  const response: Response = await fetch(`${MEDASK_API_BASE_URL}${API_PREFIX}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })

  if (!response.ok) {
    clearAccessToken()
    return false
  }

  const raw: unknown = await response.json().catch((): unknown => null)
  const refreshed: MedaskDoctorsApiTokenPair = extractEnvelopeData<MedaskDoctorsApiTokenPair>(raw)
  writeAccessToken(refreshed.access_token)
  return true
}

/**
 * Perform an authenticated JSON request against the MedAsk backend, unwrapping
 * the canonical `{ data, errors }` envelope and transparently refreshing the
 * access token once on a 401.
 *
 * @param requestOptions - Request path, fetch options, and retry flag.
 * @returns The envelope's `data` payload typed as `T`.
 * @throws Error with the backend error message on a non-2xx response, or after
 *   a failed token refresh.
 */
async function request<T>({ path, options = {}, retry = true }: RequestOptions): Promise<T> {
  const url: string = `${MEDASK_API_BASE_URL}${API_PREFIX}${path}`
  const response: Response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(),
      ...((options.headers as Record<string, string> | undefined) ?? {}),
    },
  })

  if (response.status === 401 && retry) {
    const refreshed: boolean = await refreshTokens()
    if (refreshed) {
      return request<T>({ path, options, retry: false })
    }
    clearAccessToken()
    notifySessionExpired()
    throw new Error('Session expired. Please sign in again.')
  }

  const raw: unknown = await response.json().catch((): unknown => null)

  if (!response.ok) {
    throw new MedaskDoctorsApiError({ message: extractEnvelopeError(raw) ?? `Request failed: ${response.status}`, status: response.status, code: isRecord(raw) && isRecord(raw.errors) && typeof raw.errors.code === 'string' ? raw.errors.code : null })
  }

  return extractEnvelopeData<T>(raw)
}

/** A downloaded file: its bytes and the name the server suggested. */
export interface DownloadedFile {
  readonly blob: Blob
  readonly filename: string
}

function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) {
    return fallback
  }
  const match: RegExpMatchArray | null = header.match(/filename="?([^";]+)"?/)
  return match?.[1] ?? fallback
}

/**
 * Fetch a binary attachment with the same auth and refresh behaviour as
 * {@link request}.
 *
 * A plain `<a download href>` cannot be used for these endpoints: the access
 * token lives in module memory, and a browser navigation carries no
 * Authorization header, so the server answers 401 and the browser cheerfully
 * saves the error envelope as a file.
 *
 * @param requestOptions - Request path, fetch options, and retry flag.
 * @param fallbackFilename - Name to use when the server suggests none.
 * @returns The file bytes and its filename.
 * @throws MedaskDoctorsApiError on a non-2xx response.
 */
async function requestFile(
  { path, options = {}, retry = true }: RequestOptions,
  fallbackFilename: string,
): Promise<DownloadedFile> {
  const url: string = `${MEDASK_API_BASE_URL}${API_PREFIX}${path}`
  const response: Response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: { ...buildAuthHeaders(), ...((options.headers as Record<string, string> | undefined) ?? {}) },
  })

  if (response.status === 401 && retry) {
    const refreshed: boolean = await refreshTokens()
    if (refreshed) {
      return requestFile({ path, options, retry: false }, fallbackFilename)
    }
    clearAccessToken()
    throw new MedaskDoctorsApiError({ message: 'Session expired. Please sign in again.', status: 401, code: null })
  }

  if (!response.ok) {
    const raw: unknown = await response.json().catch((): unknown => null)
    throw new MedaskDoctorsApiError({
      message: extractEnvelopeError(raw) ?? `Request failed: ${response.status}`,
      status: response.status,
      code: null,
    })
  }

  return {
    blob: await response.blob(),
    filename: filenameFromDisposition(
      response.headers.get('content-disposition'),
      fallbackFilename,
    ),
  }
}

function buildStreamUrl(conversationId: string): string {
  return `${MEDASK_API_BASE_URL}${API_PREFIX}/conversations/${conversationId}/chat/stream`
}

function buildStreamHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...buildAuthHeaders(),
  }
}

class UploadUnauthorizedError extends Error {}

function sendUploadRequest(params: {
  conversationId: string
  file: File
  onProgress?: (percent: number) => void
}): Promise<MedaskDoctorsApiConversationDocument> {
  // FormData is rebuilt per attempt: a consumed FormData must not be re-sent,
  // but the File it wraps is a re-readable Blob handle.
  const formData: FormData = new FormData()
  formData.append('file', params.file)
  const url: string = `${MEDASK_API_BASE_URL}${API_PREFIX}/conversations/${params.conversationId}/documents`
  // XHR (not fetch) so upload progress events are available for the progress bar.
  return new Promise((resolve, reject) => {
    const xhr: XMLHttpRequest = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.withCredentials = true
    Object.entries(buildAuthHeaders()).forEach(([key, value]) => xhr.setRequestHeader(key, value))
    xhr.upload.onprogress = (event: ProgressEvent): void => {
      if (event.lengthComputable && params.onProgress) {
        params.onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = (): void => {
      if (xhr.status === 401) {
        reject(new UploadUnauthorizedError('Upload unauthorized'))
        return
      }
      const isSuccess: boolean = xhr.status >= 200 && xhr.status < 300
      let raw: unknown = null
      try {
        raw = JSON.parse(xhr.responseText)
      } catch {
        // A 502/504 from Traefik or a proxy returns HTML, not JSON — surface the
        // status code instead of leaving the upload chip stuck at 'uploading' forever.
        reject(new Error(`Upload failed — unexpected response (${xhr.status})`))
        return
      }
      if (!isSuccess) {
        reject(new Error(extractEnvelopeError(raw) ?? `Upload failed: ${xhr.status}`))
        return
      }
      resolve(extractEnvelopeData<MedaskDoctorsApiConversationDocument>(raw))
    }
    xhr.onerror = (): void => reject(new Error('Upload failed — network error'))
    xhr.send(formData)
  })
}

/**
 * Typed HTTP client for the MedAsk doctors backend (`/md/api/v1`).
 *
 * Owns JWT access-token memory, Bearer-header injection, one-shot
 * refresh-on-401 via HttpOnly cookie, and the canonical response-envelope
 * unwrapping. The refresh token never touches JS storage — it lives in the
 * `medask_refresh_token` HttpOnly cookie set by the backend. SSE streaming is
 * performed by `ChatTurn`, which reuses
 * {@link buildStreamUrl} / {@link buildStreamHeaders} from here.
 */
/**
 * The summary plugin is reached only through the core's generic plugin route
 * (FR-27 27.b IP-2); the core forwards with the doctor's identity.
 */
const SUMMARY_PLUGIN_PATH: string = '/plugins/summary'

export const medaskDoctorsApiClient = {
  /**
   * Store the access token from a fresh login or register response.
   * The refresh token in the pair is intentionally ignored — it lives in the
   * HttpOnly cookie managed by the backend.
   */
  storeTokens(pair: MedaskDoctorsApiTokenPair): void {
    writeAccessToken(pair.access_token)
  },

  clearTokens(): void {
    clearAccessToken()
  },

  /** Be told when the session has ended and could not be renewed. Returns a function that stops listening. */
  onSessionExpired(listener: () => void): () => void {
    sessionExpiredListeners.add(listener)
    return (): void => {
      sessionExpiredListeners.delete(listener)
    }
  },

  hasTokens(): boolean {
    return _memoryAccessToken !== null
  },

  auth: {
    async login(params: { email: string; password: string }): Promise<MedaskDoctorsApiTokenPair> {
      const pair: MedaskDoctorsApiTokenPair = await request<MedaskDoctorsApiTokenPair>({
        path: '/auth/email-password/login',
        options: {
          method: 'POST',
          body: JSON.stringify({ email: params.email, password: params.password }),
        },
        retry: false,
      })
      writeAccessToken(pair.access_token)
      return pair
    },

    async register(params: {
      email: string
      password: string
      full_name?: string
    }): Promise<MedaskDoctorsApiTokenPair> {
      const pair: MedaskDoctorsApiTokenPair = await request<MedaskDoctorsApiTokenPair>({
        path: '/auth/email-password/register',
        options: { method: 'POST', body: JSON.stringify(params) },
        retry: false,
      })
      writeAccessToken(pair.access_token)
      return pair
    },

    /** Classify a verified Google identity without assuming it grants a session. */
    async google(params: { credential: string; signal?: AbortSignal }): Promise<GoogleSignInResult> {
      return googleRequest({ path: '/auth/google', body: { credential: params.credential }, signal: params.signal })
    },

    /** Complete first-password setup; reject every non-authenticated result. */
    async setGooglePassword(params: { credential: string; password: string; passwordConfirmation: string; signal?: AbortSignal }): Promise<MedaskDoctorsApiTokenPair> {
      const result: GoogleSignInResult = await googleRequest({ path: '/auth/google-passwords',
        body: { credential: params.credential, password: params.password, password_confirmation: params.passwordConfirmation }, completion: true, signal: params.signal })
      if (result.outcome !== 'authenticated') throw new Error('Malformed MedAsk API response.')
      return result
    },

    /** Prove ownership before linking; the existing password is never replaced. */
    async linkGoogle(params: { credential: string; password: string; signal?: AbortSignal }): Promise<MedaskDoctorsApiTokenPair> {
      const result: GoogleSignInResult = await googleRequest({ path: '/auth/google-links',
        body: { credential: params.credential, password: params.password }, completion: true, signal: params.signal })
      if (result.outcome !== 'authenticated') throw new Error('Malformed MedAsk API response.')
      return result
    },

    /**
     * Attempt to restore the session from the HttpOnly refresh cookie.
     * Call this on page load when `hasTokens()` is false.
     *
     * @returns `true` when the session was restored, `false` when the cookie is
     *   absent or expired.
     */
    async tryRefresh(): Promise<boolean> {
      return refreshTokens()
    },

    async logout(): Promise<void> {
      await request<unknown>({ path: '/auth/logout', options: { method: 'POST' } }).catch(
        (): void => undefined,
      )
      clearAccessToken()
    },

    async requestPasswordReset(params: { email: string }): Promise<{ message: string }> {
      return request<{ message: string }>({
        path: '/auth/forgot-password-requests',
        options: { method: 'POST', body: JSON.stringify({ email: params.email }) },
        retry: false,
      })
    },

    async verifyPasswordResetToken(params: { token: string }): Promise<{ valid: true }> {
      return request<{ valid: true }>({
        path: '/auth/forgot-password-verifications',
        options: { method: 'POST', body: JSON.stringify({ token: params.token }) },
        retry: false,
      })
    },

    async resetPassword(params: {
      token: string
      password: string
      passwordConfirmation: string
    }): Promise<{ message: string }> {
      return request<{ message: string }>({
        path: '/auth/password-resets',
        options: {
          method: 'POST',
          body: JSON.stringify({
            token: params.token,
            password: params.password,
            password_confirmation: params.passwordConfirmation,
          }),
        },
        retry: false,
      })
    },
  },

  profile: {
    async get(): Promise<MedaskDoctorsApiProfile> {
      return request<MedaskDoctorsApiProfile>({ path: '/profile' })
    },

    async update(body: UpdateProfileBody): Promise<MedaskDoctorsApiProfile> {
      return request<MedaskDoctorsApiProfile>({
        path: '/profile',
        options: { method: 'PUT', body: JSON.stringify(body) },
      })
    },
  },

  access: {
    async redeem(params: { access_code: string }): Promise<MedaskDoctorsApiAccessGrant> {
      return request<MedaskDoctorsApiAccessGrant>({
        path: '/access/redeem',
        options: { method: 'POST', body: JSON.stringify(params) },
      })
    },
  },

  onboarding: {
    async bootstrap(): Promise<DoctorBootstrapResponse> {
      return request<DoctorBootstrapResponse>({ path: '/onboarding/bootstrap' })
    },
  },

  doctorsMe: {
    async usage(): Promise<DoctorsUsageSnapshot> {
      return request<DoctorsUsageSnapshot>({ path: '/doctors/me/usage' })
    },

    async sidebarSummary(): Promise<DoctorSidebarSummary> {
      return request<DoctorSidebarSummary>({ path: '/doctors/me/sidebar-summary' })
    },
  },

  async search(params: { query: string; scope?: string }): Promise<DoctorsSearchResult[]> {
    const qs: string = new URLSearchParams({
      q: params.query,
      scope: params.scope ?? 'chats,patients',
    }).toString()
    const result: { items: DoctorsSearchResult[] } = await request<{ items: DoctorsSearchResult[] }>({
      path: `/search?${qs}`,
    })
    return result.items
  },

  conversations: {
    async list(params: { page?: number; per_page?: number } = {}): Promise<MedaskDoctorsApiConversation[]> {
      const qs: string = new URLSearchParams({
        page: String(params.page ?? 1),
        per_page: String(params.per_page ?? 50),
      }).toString()
      return request<MedaskDoctorsApiConversation[]>({ path: `/conversations?${qs}` })
    },

    async get(conversationId: string): Promise<MedaskDoctorsApiConversation> {
      return request<MedaskDoctorsApiConversation>({ path: `/conversations/${conversationId}` })
    },

    async create(params: {
      title?: string
      specialty?: string
      country_code?: string
    }): Promise<MedaskDoctorsApiCreatedConversation> {
      return request<MedaskDoctorsApiCreatedConversation>({
        path: '/conversations',
        options: { method: 'POST', body: JSON.stringify(params) },
      })
    },

    async listMessages(params: {
      conversationId: string
      page?: number
      per_page?: number
    }): Promise<MedaskDoctorsApiMessage[]> {
      const qs: string = new URLSearchParams({
        page: String(params.page ?? 1),
        per_page: String(params.per_page ?? 100),
      }).toString()
      return request<MedaskDoctorsApiMessage[]>({
        path: `/conversations/${params.conversationId}/messages?${qs}`,
      })
    },

    async rename(params: { conversationId: string; title: string }): Promise<MedaskDoctorsApiConversation> {
      return request<MedaskDoctorsApiConversation>({
        path: `/conversations/${params.conversationId}`,
        options: { method: 'PATCH', body: JSON.stringify({ title: params.title }) },
      })
    },

    async remove(params: { conversationId: string }): Promise<void> {
      await request<unknown>({
        path: `/conversations/${params.conversationId}`,
        options: { method: 'DELETE' },
      })
    },
  },

  conversationDocuments: {
    async list(params: { conversationId: string }): Promise<MedaskDoctorsApiConversationDocument[]> {
      return request<MedaskDoctorsApiConversationDocument[]>({
        path: `/conversations/${params.conversationId}/documents`,
      })
    },

    async upload(params: {
      conversationId: string
      file: File
      onProgress?: (percent: number) => void
    }): Promise<MedaskDoctorsApiConversationDocument> {
      try {
        return await sendUploadRequest({
          conversationId: params.conversationId,
          file: params.file,
          onProgress: params.onProgress,
        })
      } catch (error: unknown) {
        if (!(error instanceof UploadUnauthorizedError)) {
          throw error
        }
        await refreshTokens()
        return await sendUploadRequest({
          conversationId: params.conversationId,
          file: params.file,
          onProgress: params.onProgress,
        })
      }
    },

    async remove(params: { conversationId: string; conversationDocumentId: string }): Promise<void> {
      await request<unknown>({
        path: `/conversations/${params.conversationId}/documents/${params.conversationDocumentId}`,
        options: { method: 'DELETE' },
      })
    },
  },

  summary: {
    /**
     * Start a generation, or join the one already running.
     *
     * @param conversationId - Conversation to summarise.
     * @returns The pending row to poll. A second call while one is running
     *   returns the running row rather than starting a second generation.
     */
    async create(conversationId: string): Promise<DoctorsClinicalSummary> {
      return request<DoctorsClinicalSummary>({
        path: `${SUMMARY_PLUGIN_PATH}/conversations/${conversationId}/summary`,
        options: { method: 'POST' },
      })
    },

    /**
     * Read the conversation's current generation.
     *
     * @param conversationId - Conversation to read.
     * @returns The newest generation, whatever its status.
     */
    async get(conversationId: string): Promise<DoctorsClinicalSummary> {
      return request<DoctorsClinicalSummary>({
        path: `${SUMMARY_PLUGIN_PATH}/conversations/${conversationId}/summary`,
      })
    },

    /**
     * Download the conversation's readable summary as a PDF.
     *
     * Fetched with the bearer token rather than linked to: see
     * {@link requestFile}.
     *
     * @param conversationId - Conversation to export.
     * @returns The PDF bytes and the server's suggested filename.
     */
    async downloadPdf(conversationId: string): Promise<DownloadedFile> {
      return requestFile(
        { path: `${SUMMARY_PLUGIN_PATH}/conversations/${conversationId}/summary.pdf` },
        `clinical-summary-${conversationId}.pdf`,
      )
    },
  },

  chat: {
    buildStreamUrl,
    buildStreamHeaders,
  },

  /**
   * Patient layer. The server side of this is still to be built, so the paths
   * here are the screen's working assumption, not an agreed contract.
   */
  patients: {
    async list(): Promise<DoctorsPatient[]> {
      return request<DoctorsPatient[]>({ path: '/patients' })
    },

    async get(patientId: string): Promise<DoctorsPatient> {
      return request<DoctorsPatient>({ path: `/patients/${patientId}` })
    },

    async create(body: DoctorsPatientForm): Promise<DoctorsPatient> {
      return request<DoctorsPatient>({
        path: '/patients',
        options: { method: 'POST', body: JSON.stringify(body) },
      })
    },

    async update(params: { patientId: string; body: DoctorsPatientForm }): Promise<DoctorsPatient> {
      return request<DoctorsPatient>({
        path: `/patients/${params.patientId}`,
        options: { method: 'PUT', body: JSON.stringify(params.body) },
      })
    },

    async remove(patientId: string): Promise<void> {
      await request<unknown>({ path: `/patients/${patientId}`, options: { method: 'DELETE' } })
    },

    /** Upload one report. Resolves when the server has the file; reading it carries on after. */
    uploadReport(params: {
      patientId: string
      file: File
      onProgress?: (percent: number) => void
    }): Promise<DoctorsPatientReport> {
      const formData: FormData = new FormData()
      formData.append('file', params.file)
      return new Promise((resolve, reject): void => {
        const xhr: XMLHttpRequest = new XMLHttpRequest()
        xhr.open('POST', `${MEDASK_API_BASE_URL}${API_PREFIX}/patients/${params.patientId}/reports`)
        xhr.withCredentials = true
        Object.entries(buildAuthHeaders()).forEach(([key, value]) => xhr.setRequestHeader(key, value))
        xhr.upload.onprogress = (event: ProgressEvent): void => {
          if (event.lengthComputable && params.onProgress) {
            params.onProgress(Math.round((event.loaded / event.total) * 100))
          }
        }
        xhr.onload = (): void => {
          let raw: unknown = null
          try {
            raw = JSON.parse(xhr.responseText)
          } catch {
            reject(new Error(`Upload failed (${xhr.status})`))
            return
          }
          if (xhr.status < 200 || xhr.status >= 300) {
            reject(new Error(extractEnvelopeError(raw) ?? `Upload failed: ${xhr.status}`))
            return
          }
          resolve(extractEnvelopeData<DoctorsPatientReport>(raw))
        }
        xhr.onerror = (): void => reject(new Error('Upload failed. Check your connection.'))
        xhr.send(formData)
      })
    },

    async getReport(params: { patientId: string; reportId: string }): Promise<DoctorsPatientReport> {
      return request<DoctorsPatientReport>({ path: `/patients/${params.patientId}/reports/${params.reportId}` })
    },

    /** The stored file itself, for the report viewer and for Download. */
    async getReportFile(params: { patientId: string; reportId: string; signal?: AbortSignal }): Promise<Blob> {
      const response: Response = await fetch(
        `${MEDASK_API_BASE_URL}${API_PREFIX}/patients/${params.patientId}/reports/${params.reportId}/file`,
        { credentials: 'include', headers: buildAuthHeaders(), signal: params.signal },
      )
      if (!response.ok) {
        throw new MedaskDoctorsApiError({
          message: `Request failed: ${response.status}`,
          status: response.status,
          code: null,
        })
      }
      return response.blob()
    },

    async removeReport(params: { patientId: string; reportId: string }): Promise<void> {
      await request<unknown>({
        path: `/patients/${params.patientId}/reports/${params.reportId}`,
        options: { method: 'DELETE' },
      })
    },

    async saveVisit(params: {
      patientId: string
      visitId?: string
      body: DoctorsPatientVisitForm
    }): Promise<DoctorsPatientVisit> {
      return request<DoctorsPatientVisit>({
        path: params.visitId
          ? `/patients/${params.patientId}/visits/${params.visitId}`
          : `/patients/${params.patientId}/visits`,
        options: { method: params.visitId ? 'PUT' : 'POST', body: JSON.stringify(params.body) },
      })
    },

    async removeVisit(params: { patientId: string; visitId: string }): Promise<void> {
      await request<unknown>({
        path: `/patients/${params.patientId}/visits/${params.visitId}`,
        options: { method: 'DELETE' },
      })
    },

    /** Start a new chat about this patient. Returns the conversation to open. */
    async createChat(patientId: string): Promise<{ conversation_id: string }> {
      return request<{ conversation_id: string }>({
        path: `/patients/${patientId}/chats`,
        options: { method: 'POST' },
      })
    },

    /** Turn a consultation recording into text. The audio is not kept once the text is back. */
    async transcribe(params: { patientId: string; audio: Blob; signal?: AbortSignal }): Promise<{ text: string }> {
      const formData: FormData = new FormData()
      formData.append('audio', params.audio)
      const response: Response = await fetch(
        `${MEDASK_API_BASE_URL}${API_PREFIX}/patients/${params.patientId}/transcriptions`,
        { method: 'POST', credentials: 'include', headers: buildAuthHeaders(), body: formData, signal: params.signal },
      )
      const raw: unknown = await response.json().catch((): unknown => null)
      if (!response.ok) {
        throw new MedaskDoctorsApiError({
          message: extractEnvelopeError(raw) ?? `Request failed: ${response.status}`,
          status: response.status,
          code: null,
        })
      }
      return extractEnvelopeData<{ text: string }>(raw)
    },
  },
}
