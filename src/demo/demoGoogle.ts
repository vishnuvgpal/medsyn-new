// A stand-in for Google's sign-in script. The real one draws Google's own
// button inside the page; this draws a look-alike that hands back a sample
// credential, so the Google flows can be reviewed without a Google account.
import type { GoogleCredentialResponse, GoogleIdentityApi } from '@/composables/useGoogleIdentity'

const GOOGLE_MARK: string =
  '<svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true">' +
  '<path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-2.8-.4-4H24v7.3h12.1c-.2 2-1.6 5-4.5 7l6.9 5.4c4.1-3.8 6.6-9.4 6.6-15.7z"/>' +
  '<path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-6.9-5.4c-1.8 1.3-4.3 2.2-7.6 2.2-5.8 0-10.7-3.8-12.5-9.1l-7.1 5.5C8.1 41.1 15.4 46 24 46z"/>' +
  '<path fill="#FBBC05" d="M11.5 28.4c-.5-1.4-.7-2.9-.7-4.4s.3-3 .7-4.4l-7.1-5.5C2.9 17.1 2 20.4 2 24s.9 6.9 2.4 9.9l7.1-5.5z"/>' +
  '<path fill="#EA4335" d="M24 10.5c4.1 0 6.9 1.8 8.5 3.3l6.2-6C34.9 4.4 29.9 2 24 2 15.4 2 8.1 6.9 4.4 14.1l7.1 5.5c1.8-5.3 6.7-9.1 12.5-9.1z"/>' +
  '</svg>'

export function installDemoGoogle(): void {
  let onCredential: ((response: GoogleCredentialResponse) => void) | null = null

  const api: GoogleIdentityApi = {
    initialize(config): void {
      onCredential = config.callback
    },
    renderButton(parent: HTMLElement): void {
      const button: HTMLButtonElement = document.createElement('button')
      button.type = 'button'
      button.className = 'demo-google-button'
      button.innerHTML = `${GOOGLE_MARK}<span>Continue with Google</span>`
      button.style.cssText = [
        'display:flex', 'align-items:center', 'justify-content:center', 'gap:10px', 'width:100%',
        'height:44px', 'padding:0 16px', 'border:1px solid var(--border-primary)',
        'border-radius:var(--radius-md)', 'background:var(--bg-primary)', 'color:var(--text-secondary)',
        'box-shadow:var(--shadow-xs)', 'font-size:16px', 'line-height:24px', 'font-weight:600',
      ].join(';')
      button.addEventListener('click', (): void => onCredential?.({ credential: 'demo-google-credential' }))
      parent.replaceChildren(button)
    },
  }

  ;(window as unknown as { google: { accounts: { id: GoogleIdentityApi } } }).google = { accounts: { id: api } }
}
