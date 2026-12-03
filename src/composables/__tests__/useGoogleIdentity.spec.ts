import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const flags = vi.hoisted((): { clientId: string } => ({ clientId: 'client-id.apps.googleusercontent.com' }))

vi.mock('@/lib/medaskDoctorsFlags', () => ({
  get MEDASK_GOOGLE_CLIENT_ID(): string {
    return flags.clientId
  },
}))

import {
  GOOGLE_IDENTITY_SCRIPT_URL,
  resetGoogleIdentityForTests,
  useGoogleIdentity,
  type GoogleCredentialResponse,
  type GoogleIdentityApi,
} from '@/composables/useGoogleIdentity'

interface GoogleTestWindow {
  google?: { accounts: { id: GoogleIdentityApi } }
}

function installFakeGoogle(): { api: GoogleIdentityApi; fireCredential: (credential: string) => void } {
  let callback: ((response: GoogleCredentialResponse) => void) | null = null
  const api: GoogleIdentityApi = {
    initialize: vi.fn((config: { callback: (response: GoogleCredentialResponse) => void }): void => {
      callback = config.callback
    }),
    renderButton: vi.fn(),
  }
  ;(window as unknown as GoogleTestWindow).google = { accounts: { id: api } }
  return {
    api,
    fireCredential: (credential: string): void => callback?.({ credential }),
  }
}

describe('useGoogleIdentity', (): void => {
  let appendedScripts: HTMLScriptElement[] = []

  beforeEach((): void => {
    flags.clientId = 'client-id.apps.googleusercontent.com'
    resetGoogleIdentityForTests()
    appendedScripts = []
    // Capture the script instead of letting the test DOM try to fetch it.
    vi.spyOn(document.head, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
      appendedScripts.push(node as unknown as HTMLScriptElement)
      return node
    })
  })

  afterEach((): void => {
    delete (window as unknown as GoogleTestWindow).google
    vi.restoreAllMocks()
  })

  function appendedGoogleScript(): HTMLScriptElement | undefined {
    return appendedScripts.find((script: HTMLScriptElement): boolean => script.src === GOOGLE_IDENTITY_SCRIPT_URL)
  }

  it('is unavailable and renders nothing when no client ID is configured', async (): Promise<void> => {
    flags.clientId = ''
    const onCredential = vi.fn()
    const { isAvailable, renderButton } = useGoogleIdentity()

    await renderButton({ container: document.createElement('div'), onCredential, width: 300 })

    expect(isAvailable).toBe(false)
    expect(appendedGoogleScript()).toBeUndefined()
  })

  it('initializes Google with the client ID, renders the button, and forwards credentials', async (): Promise<void> => {
    const { api, fireCredential } = installFakeGoogle()
    const onCredential = vi.fn()
    const container: HTMLElement = document.createElement('div')

    await useGoogleIdentity().renderButton({ container, onCredential, width: 320 })
    fireCredential('google-id-token')

    expect(api.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: 'client-id.apps.googleusercontent.com', ux_mode: 'popup' }),
    )
    expect(api.renderButton).toHaveBeenCalledWith(container, expect.objectContaining({ width: 320 }))
    expect(onCredential).toHaveBeenCalledWith('google-id-token')
  })

  it('loads the Google script when it is not on the page yet', async (): Promise<void> => {
    const pending: Promise<void> = useGoogleIdentity().renderButton({
      container: document.createElement('div'),
      onCredential: vi.fn(),
      width: 300,
    })
    const script: HTMLScriptElement | undefined = appendedGoogleScript()
    expect(script).toBeDefined()

    const { api } = installFakeGoogle()
    script?.onload?.(new Event('load'))
    await pending

    expect(api.renderButton).toHaveBeenCalledOnce()
  })

  it('rejects with a readable message when the Google script fails to load', async (): Promise<void> => {
    const pending: Promise<void> = useGoogleIdentity().renderButton({
      container: document.createElement('div'),
      onCredential: vi.fn(),
      width: 300,
    })
    const script: HTMLScriptElement | undefined = appendedGoogleScript()
    script?.onerror?.(new Event('error'))

    await expect(pending).rejects.toThrow('Google sign-in could not be loaded')
  })
})
