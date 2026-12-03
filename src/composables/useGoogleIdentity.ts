import { MEDASK_GOOGLE_CLIENT_ID } from '@/lib/medaskDoctorsFlags'

export const GOOGLE_IDENTITY_SCRIPT_URL: string = 'https://accounts.google.com/gsi/client'

/** Response passed to the Google Identity Services credential callback. */
export interface GoogleCredentialResponse {
  credential: string
}

/** The subset of the Google Identity Services API this app uses. */
export interface GoogleIdentityApi {
  initialize(config: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
    ux_mode?: 'popup' | 'redirect'
  }): void
  renderButton(
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon'
      theme?: 'outline' | 'filled_blue' | 'filled_black'
      size?: 'large' | 'medium' | 'small'
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
      shape?: 'rectangular' | 'pill' | 'circle' | 'square'
      logo_alignment?: 'left' | 'center'
      width?: number
    },
  ): void
}

interface GoogleIdentityWindow extends Window {
  google?: { accounts?: { id?: GoogleIdentityApi } }
}

let scriptPromise: Promise<GoogleIdentityApi> | null = null

function readGoogleIdentityApi(): GoogleIdentityApi | null {
  const googleWindow: GoogleIdentityWindow = window as GoogleIdentityWindow
  return googleWindow.google?.accounts?.id ?? null
}

function injectScript(): Promise<GoogleIdentityApi> {
  return new Promise<GoogleIdentityApi>((resolve, reject): void => {
    const script: HTMLScriptElement = document.createElement('script')
    script.src = GOOGLE_IDENTITY_SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = (): void => {
      const api: GoogleIdentityApi | null = readGoogleIdentityApi()
      if (api) {
        resolve(api)
        return
      }
      reject(new Error('Google sign-in failed to start.'))
    }
    script.onerror = (): void => {
      reject(new Error('Google sign-in could not be loaded. Check your connection and try again.'))
    }
    document.head.appendChild(script)
  })
}

/** Load the Google Identity Services script once and return its API. */
function loadGoogleIdentity(): Promise<GoogleIdentityApi> {
  const existing: GoogleIdentityApi | null = readGoogleIdentityApi()
  if (existing) {
    return Promise.resolve(existing)
  }
  if (!scriptPromise) {
    scriptPromise = injectScript().catch((error: unknown): never => {
      scriptPromise = null
      throw error
    })
  }
  return scriptPromise
}

/** Reset the cached script promise. Test-only. */
export function resetGoogleIdentityForTests(): void {
  scriptPromise = null
}

/**
 * Render the official "Continue with Google" button and receive ID tokens.
 *
 * The button is hidden (isAvailable === false) when no client ID is configured.
 */
export function useGoogleIdentity() {
  const isAvailable: boolean = MEDASK_GOOGLE_CLIENT_ID !== ''

  async function renderButton(params: {
    container: HTMLElement
    onCredential: (credential: string) => void
    width: number
  }): Promise<void> {
    if (!isAvailable) {
      return
    }
    const api: GoogleIdentityApi = await loadGoogleIdentity()
    api.initialize({
      client_id: MEDASK_GOOGLE_CLIENT_ID,
      callback: (response: GoogleCredentialResponse): void => params.onCredential(response.credential),
      ux_mode: 'popup',
    })
    api.renderButton(params.container, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'center',
      width: params.width,
    })
  }

  return {
    isAvailable,
    renderButton,
  }
}
