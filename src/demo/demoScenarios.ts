// Every state on the register, with how to reach it. IDs match the state register.
import type { DemoScenario, DemoScenarioGroup, DemoStep } from '@/demo/demoTypes'

const EMAIL: string = 'priya.sharma@apollohospitals.com'
const LOGIN: string = 'POST /auth/email-password/login'
const REGISTER: string = 'POST /auth/email-password/register'
const FORGOT: string = 'POST /auth/forgot-password-requests'
const VERIFY: string = 'POST /auth/forgot-password-verifications'
const RESET: string = 'POST /auth/password-resets'
const REDEEM: string = 'POST /access/redeem'
const PROFILE: string = 'PUT /profile'
const GOOGLE: string = 'POST /auth/google'
const GOOGLE_PASSWORD: string = 'POST /auth/google-passwords'
const GOOGLE_EMAIL: string = 'priya.sharma@gmail.com'
const NEEDS_PASSWORD = { [GOOGLE]: { outcome: 'password_required', email: GOOGLE_EMAIL } }
const NEEDS_LINK = { [GOOGLE]: { outcome: 'link_confirmation_required', email: EMAIL } }
const GOOGLE_CLICK: DemoStep = { click: '.demo-google-button' }

function signIn(email: string, password: string): DemoStep[] {
  return [
    { fill: '#doctor-login-email', value: email },
    { fill: '#doctor-login-password', value: password },
    { submit: '.doctors-entry-form' },
  ]
}

function createAccount(email: string, password: string): DemoStep[] {
  return [
    { fill: '#doctor-register-email', value: email },
    { fill: '#doctor-register-password', value: password },
    { submit: '.doctors-entry-form' },
  ]
}

function resetPassword(password: string, confirmation: string): DemoStep[] {
  return [
    { fill: '#doctor-reset-password', value: password },
    { fill: '#doctor-reset-password-confirmation', value: confirmation },
    { submit: '.doctors-reset-form' },
  ]
}

function redeem(code: string, submit: boolean = true): DemoStep[] {
  const steps: DemoStep[] = [{ fill: '#doctor-coupon-code', value: code }]
  if (submit) steps.push({ submit: '.doctors-coupon-panel' })
  return steps
}

const PROFILE_FILLED: DemoStep[] = [
  { fill: '#doctor-profile-name', value: 'Dr. Priya Sharma' },
  { fill: '#doctor-profile-specialty', value: 'Cardiology' },
  { fill: '#doctor-profile-phone', value: '+91 98765 43210' },
  { fill: '#doctor-profile-setting', value: 'Private hospital' },
]

const SIGN_IN_AND_ONBOARDING: DemoScenario[] = [
  // A1 Sign in
  { id: 'a1-default', screenId: 'A1', screen: 'Sign in', label: 'Default', path: '/login', session: 'out' },
  { id: 'a1-email-error', screenId: 'A1', screen: 'Sign in', label: 'Email format error', path: '/login', session: 'out', steps: signIn('priya.sharma@apollo', '') },
  { id: 'a1-wrong', screenId: 'A1', screen: 'Sign in', label: 'Wrong email or password', path: '/login', session: 'out', steps: signIn(EMAIL, 'wrong') },
  { id: 'a1-signing-in', screenId: 'A1', screen: 'Sign in', label: 'Signing in', path: '/login', session: 'out', answers: { [LOGIN]: 'slow' }, steps: signIn(EMAIL, 'clinic-rounds') },
  { id: 'a1-offline', screenId: 'A1', screen: 'Sign in', label: 'Offline', path: '/login', session: 'out', answers: { [LOGIN]: 'offline' }, steps: signIn(EMAIL, 'clinic-rounds') },
  { id: 'a1-google-only', screenId: 'A1', screen: 'Sign in', label: 'Account uses Google sign-in', path: '/login', session: 'out', answers: { [LOGIN]: { status: 400, code: 'google_account', message: 'This account uses Google sign-in. Please sign in with Google.' } }, steps: signIn(EMAIL, 'clinic-rounds') },

  { id: 'a1-google', screenId: 'A1', screen: 'Sign in', label: 'Google sign-in in progress', path: '/login', session: 'out', answers: { [GOOGLE]: 'slow' }, steps: [GOOGLE_CLICK], note: "Google draws its own button, so the spinner sits on our Sign in button while Google finishes." },

  // A10 Link Google to an existing account
  { id: 'a10-confirm', screenId: 'A10', screen: 'Link Google to an existing account', label: 'Confirm', path: '/login', session: 'out', payloads: NEEDS_LINK, steps: [GOOGLE_CLICK] },
  { id: 'a10-password', screenId: 'A10', screen: 'Link Google to an existing account', label: 'Enter current password', path: '/login', session: 'out', payloads: NEEDS_LINK, steps: [GOOGLE_CLICK, { click: '.google-dialog .is-primary' }] },
  { id: 'a10-error', screenId: 'A10', screen: 'Link Google to an existing account', label: 'Wrong password', path: '/login', session: 'out', payloads: NEEDS_LINK, steps: [GOOGLE_CLICK, { click: '.google-dialog .is-primary' }, { fill: '#google-current-password', value: 'wrong' }, { submit: '.google-dialog form' }] },

  // A2 Forgot password
  { id: 'a2-default', screenId: 'A2', screen: 'Forgot password', label: 'Enter email', path: '/forgot-password', session: 'out' },
  { id: 'a2-email-error', screenId: 'A2', screen: 'Forgot password', label: 'Email format error', path: '/forgot-password', session: 'out', steps: [{ fill: '#doctor-forgot-email', value: 'priya.sharma@apollo' }, { submit: '.doctors-forgot-form' }] },
  { id: 'a2-sending', screenId: 'A2', screen: 'Forgot password', label: 'Sending', path: '/forgot-password', session: 'out', answers: { [FORGOT]: 'slow' }, steps: [{ fill: '#doctor-forgot-email', value: EMAIL }, { submit: '.doctors-forgot-form' }] },
  { id: 'a2-sent', screenId: 'A2', screen: 'Forgot password', label: 'Link sent', path: '/forgot-password', session: 'out', steps: [{ fill: '#doctor-forgot-email', value: EMAIL }, { submit: '.doctors-forgot-form' }] },
  { id: 'a2-error', screenId: 'A2', screen: 'Forgot password', label: 'Could not send', path: '/forgot-password', session: 'out', answers: { [FORGOT]: 'offline' }, steps: [{ fill: '#doctor-forgot-email', value: EMAIL }, { submit: '.doctors-forgot-form' }] },

  // A9 Reset password
  { id: 'a9-checking', screenId: 'A9', screen: 'Reset password (from the email link)', label: 'Checking the link', path: '/reset-password/sample-token', session: 'out', answers: { [VERIFY]: 'slow' } },
  { id: 'a9-default', screenId: 'A9', screen: 'Reset password (from the email link)', label: 'Default', path: '/reset-password/sample-token', session: 'out' },
  { id: 'a9-short', screenId: 'A9', screen: 'Reset password (from the email link)', label: 'Too short', path: '/reset-password/sample-token', session: 'out', steps: resetPassword('abc12', 'abc12') },
  { id: 'a9-mismatch', screenId: 'A9', screen: 'Reset password (from the email link)', label: 'Do not match', path: '/reset-password/sample-token', session: 'out', steps: resetPassword('clinic-rounds-24', 'clinic-round-24') },
  { id: 'a9-saving', screenId: 'A9', screen: 'Reset password (from the email link)', label: 'Saving', path: '/reset-password/sample-token', session: 'out', answers: { [RESET]: 'slow' }, steps: resetPassword('clinic-rounds-24', 'clinic-rounds-24') },
  { id: 'a9-expired', screenId: 'A9', screen: 'Reset password (from the email link)', label: 'Link expired', path: '/reset-password/expired', session: 'out' },
  { id: 'a9-done', screenId: 'A9', screen: 'Reset password (from the email link)', label: 'Password changed', path: '/reset-password/sample-token', session: 'out', steps: resetPassword('clinic-rounds-24', 'clinic-rounds-24') },

  // A3 Create account
  { id: 'a3-default', screenId: 'A3', screen: 'Create account', label: 'Default', path: '/register', session: 'out' },
  { id: 'a3-errors', screenId: 'A3', screen: 'Create account', label: 'Field errors', path: '/register', session: 'out', steps: createAccount('priya.sharma@', 'abc12') },
  { id: 'a3-creating', screenId: 'A3', screen: 'Create account', label: 'Creating', path: '/register', session: 'out', answers: { [REGISTER]: 'slow' }, steps: createAccount(EMAIL, 'clinic-rounds-24') },
  { id: 'a3-exists', screenId: 'A3', screen: 'Create account', label: 'Account already exists', path: '/register', session: 'out', steps: createAccount('taken@hospital.com', 'clinic-rounds-24') },

  { id: 'a3-google', screenId: 'A3', screen: 'Create account', label: 'Google sign-up in progress', path: '/register', session: 'out', answers: { [GOOGLE]: 'slow' }, steps: [GOOGLE_CLICK], note: "Google draws its own button, so the spinner sits on our Create account button while Google finishes." },

  // A8 Set MedSyn password (after Google)
  { id: 'a8-empty', screenId: 'A8', screen: 'Set MedSyn password (after Google)', label: 'Empty', path: '/register', session: 'out', payloads: NEEDS_PASSWORD, steps: [GOOGLE_CLICK] },
  { id: 'a8-short', screenId: 'A8', screen: 'Set MedSyn password (after Google)', label: 'Too short', path: '/register', session: 'out', payloads: NEEDS_PASSWORD, steps: [GOOGLE_CLICK, { fill: '#google-new-password', value: 'abc123' }, { submit: '.google-dialog form' }] },
  { id: 'a8-mismatch', screenId: 'A8', screen: 'Set MedSyn password (after Google)', label: 'Do not match', path: '/register', session: 'out', payloads: NEEDS_PASSWORD, steps: [GOOGLE_CLICK, { fill: '#google-new-password', value: 'clinic-rounds-24' }, { fill: '#google-confirm-password', value: 'clinic-round-24' }, { submit: '.google-dialog form' }] },
  { id: 'a8-saving', screenId: 'A8', screen: 'Set MedSyn password (after Google)', label: 'Saving', path: '/register', session: 'out', payloads: NEEDS_PASSWORD, answers: { [GOOGLE_PASSWORD]: 'slow' }, steps: [GOOGLE_CLICK, { fill: '#google-new-password', value: 'clinic-rounds-24' }, { fill: '#google-confirm-password', value: 'clinic-rounds-24' }, { submit: '.google-dialog form' }] },

  // A6 Profile setup
  { id: 'a6-default', screenId: 'A6', screen: 'Profile setup', label: 'Default', path: '/profile', session: 'new' },
  { id: 'a6-errors', screenId: 'A6', screen: 'Profile setup', label: 'Field errors', path: '/profile', session: 'new', steps: [{ fill: '#doctor-profile-phone', value: '98765' }, { submit: '.doctors-profile-form' }] },
  { id: 'a6-saving', screenId: 'A6', screen: 'Profile setup', label: 'Saving', path: '/profile', session: 'new', answers: { [PROFILE]: 'slow' }, steps: [...PROFILE_FILLED, { submit: '.doctors-profile-form' }] },

  // A5 Access code
  { id: 'a5-empty', screenId: 'A5', screen: 'Access code', label: 'Empty, button off', path: '/coupon', session: 'no-access' },
  { id: 'a5-entered', screenId: 'A5', screen: 'Access code', label: 'Entered', path: '/coupon', session: 'no-access', steps: redeem('SUNPHARMA-2026', false) },
  { id: 'a5-checking', screenId: 'A5', screen: 'Access code', label: 'Checking', path: '/coupon', session: 'no-access', answers: { [REDEEM]: 'slow' }, steps: redeem('SUNPHARMA-2026') },
  { id: 'a5-invalid', screenId: 'A5', screen: 'Access code', label: 'Invalid code', path: '/coupon', session: 'no-access', steps: redeem('SUNPHARMA-2062') },
  { id: 'a5-expired', screenId: 'A5', screen: 'Access code', label: 'Expired code', path: '/coupon', session: 'no-access', steps: redeem('OLD-2025') },
  { id: 'a5-used-up', screenId: 'A5', screen: 'Access code', label: 'Code used up', path: '/coupon', session: 'no-access', steps: redeem('FULL-2026') },
  { id: 'a5-inactive', screenId: 'A5', screen: 'Access code', label: 'Code switched off', path: '/coupon', session: 'no-access', steps: redeem('OFF-2026') },
  { id: 'a5-redeemed', screenId: 'A5', screen: 'Access code', label: 'Email already used this code', path: '/coupon', session: 'no-access', steps: redeem('USED-2026') },
  { id: 'a5-accepted', screenId: 'A5', screen: 'Access code', label: 'Accepted', path: '/coupon', session: 'no-access', steps: redeem('SUNPHARMA-2026') },
]


const QUESTION_1: string =
  'A 58-year-old with type 2 diabetes and CKD (eGFR 38, urine ACR 420 mg/g) is on metformin 1 g twice daily and a maximum-dose ARB. What should change, according to KDIGO?'
const QUESTION_2: string = 'Summarise the latest ESC guidelines for atrial fibrillation management'

function ask(question: string): DemoStep[] {
  return [
    { fill: '.doctors-composer-input', value: question },
    { click: '.doctors-composer-send' },
  ]
}

const CHAT: DemoScenario[] = [
  // C1 New chat
  { id: 'c1-default', screenId: 'C1', screen: 'New chat', label: 'Default', path: '/chat', session: 'active' },
  { id: 'c1-typing', screenId: 'C1', screen: 'New chat', label: 'Typing', path: '/chat', session: 'active', steps: [{ fill: '.doctors-composer-input', value: 'First-line treatment for hypertension in a patient with type 2 diabetes and CKD stage 3' }] },
  { id: 'c1-modes', screenId: 'C1', screen: 'New chat', label: 'Speed modes open', path: '/chat', session: 'active', steps: [{ click: '.doctors-mode-chip' }] },

  // C2 Conversation
  { id: 'c2-live', screenId: 'C2', screen: 'Conversation', label: 'Live run (waiting, status line, streaming)', path: '/chat/chat-1', session: 'active', flags: ['question-only'], steps: ask(QUESTION_1) },
  { id: 'c2-waiting', screenId: 'C2', screen: 'Conversation', label: 'Waiting', path: '/chat/chat-1', session: 'active', flags: ['question-only', 'stream-waiting'], steps: ask(QUESTION_1) },
  { id: 'c2-thinking', screenId: 'C2', screen: 'Conversation', label: 'Thinking', path: '/chat/chat-1', session: 'active', flags: ['question-only', 'stream-thinking'], steps: ask(QUESTION_1) },
  { id: 'c2-done', screenId: 'C2', screen: 'Conversation', label: 'Complete', path: '/chat/chat-1', session: 'active' },
  { id: 'c2-failed', screenId: 'C2', screen: 'Conversation', label: 'Failed, with Retry', path: '/chat/chat-1', session: 'active', flags: ['failed'] },
  { id: 'c2-attached', screenId: 'C2', screen: 'Conversation', label: 'Question with attached documents', path: '/chat/chat-2', session: 'active', flags: ['attached'] },
  { id: 'c2-reading', screenId: 'C2', screen: 'Conversation', label: 'Reading attached documents', path: '/chat/chat-2', session: 'active', flags: ['question-only', 'stream-thinking', 'reading-documents'], steps: ask(QUESTION_2) },
  { id: 'c2-table', screenId: 'C2', screen: 'Conversation', label: 'Answer with a table', path: '/chat/chat-7', session: 'active' },
  { id: 'c2-diagram', screenId: 'C2', screen: 'Conversation', label: 'Answer with a diagram', path: '/chat/chat-8', session: 'active' },
  { id: 'c2-non-medical', screenId: 'C2', screen: 'Conversation', label: 'Non-medical question', path: '/chat/chat-9', session: 'active' },
  { id: 'c2-missing', screenId: 'C2', screen: 'Conversation', label: 'Chat not found', path: '/chat/does-not-exist', session: 'active', answers: { 'GET /conversations/:id': { status: 404, code: 'conversation_not_found', message: 'Conversation not found' } } },

  // C9 Menu (history and usage)
  { id: 'c9-filled', screenId: 'C9', screen: 'Menu (history and usage)', label: 'History filled', path: '/chat/chat-1', session: 'active' },
  { id: 'c9-empty', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Empty history', path: '/chat', session: 'active', flags: ['history-empty'] },
  { id: 'c9-loading', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Loading history', path: '/chat', session: 'active', answers: { 'GET /conversations': 'slow' } },
  { id: 'c9-usage-low', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Usage low', path: '/chat', session: 'active', flags: ['usage-12'] },
  { id: 'c9-usage-near', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Usage near limit', path: '/chat', session: 'active', flags: ['usage-78'], note: 'Placeholder. Waits on the usage-limits work.' },
  { id: 'c9-usage-out', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Usage used up', path: '/chat', session: 'active', flags: ['usage-100'], note: 'Placeholder. Waits on the usage-limits work.' },
  { id: 'c9-row-menu', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Chat row menu', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-sidebar-chat-link.is-active .doctors-sidebar-chat-menu-trigger' }] },
  { id: 'c9-rename', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Renaming a chat', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-sidebar-chat-link.is-active .doctors-sidebar-chat-menu-trigger' }, { click: '.doctors-sidebar-chat-menu-item' }] },
  { id: 'c9-delete', screenId: 'C9', screen: 'Menu (history and usage)', label: 'Delete a chat: confirm', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-sidebar-chat-link.is-active .doctors-sidebar-chat-menu-trigger' }, { click: '.doctors-sidebar-chat-menu-item.is-danger' }] },

  // S8 Confirm dialog / T8 Log out
  { id: 't8-menu', screenId: 'T8', screen: 'Log out', label: 'Account menu open', path: '/chat', session: 'active', steps: [{ click: '.doctors-profile-trigger' }] },
  { id: 't8-confirm', screenId: 'T8', screen: 'Log out', label: 'Confirm', path: '/chat', session: 'active', steps: [{ click: '.doctors-profile-trigger' }, { click: '.doctors-profile-menu-item:last-child' }] },
]

export const DEMO_SCENARIO_GROUPS: DemoScenarioGroup[] = [
  { area: 'Sign-in and onboarding', scenarios: SIGN_IN_AND_ONBOARDING },
  { area: 'Chat', scenarios: CHAT },
]

export const DEMO_SCENARIOS: DemoScenario[] = DEMO_SCENARIO_GROUPS.flatMap(
  (group: DemoScenarioGroup): DemoScenario[] => group.scenarios,
)
