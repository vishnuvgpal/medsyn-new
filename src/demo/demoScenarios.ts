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
const SUMMARISE: DemoStep = { click: '.summary-plugin-action' }
const QUESTION_2: string = 'Summarise the latest ESC guidelines for atrial fibrillation management'

function ask(question: string): DemoStep[] {
  return [
    { fill: '.doctors-composer-input', value: question },
    { wait: 250 },
    { click: '.doctors-composer-send' },
  ]
}

const CHAT: DemoScenario[] = [
  // C1 New chat
  { id: 'c1-default', screenId: 'C1', screen: 'New chat', label: 'Default', path: '/chat', session: 'active' },
  { id: 'c1-typing', screenId: 'C1', screen: 'New chat', label: 'Typing', path: '/chat', session: 'active', steps: [{ fill: '.doctors-composer-input', value: 'First-line treatment for hypertension in a patient with type 2 diabetes and CKD stage 3' }] },
  { id: 'c1-first-time', screenId: 'C1', screen: 'New chat', label: 'First time: all set message', path: '/chat', session: 'active', flags: ['first-time'], note: 'Shown once, after a new doctor finishes the profile and access code. Leaves by itself after 6 seconds, or with the close button.' },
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

  // C15 Summarise this chat. Production's summary plugin: one summary, with review points.
  { id: 'c15-writing', screenId: 'C15', screen: 'Summarise this chat', label: 'Being written', path: '/chat/chat-2', session: 'active', flags: ['summary-writing'], steps: [SUMMARISE] },
  { id: 'c15-ready', screenId: 'C15', screen: 'Summarise this chat', label: 'Summary, with review points', path: '/chat/chat-2', session: 'active', flags: ['summary-ready'], steps: [SUMMARISE] },
  { id: 'c15-failed', screenId: 'C15', screen: 'Summarise this chat', label: 'Could not be written', path: '/chat/chat-2', session: 'active', flags: ['summary-failed'], steps: [SUMMARISE, { wait: 6200 }] },
  { id: 'c15-off', screenId: 'C15', screen: 'Summarise this chat', label: 'Plugin switched off: no Summarise button', path: '/chat/chat-2', session: 'active', flags: ['summary-off'], note: 'The server switches the summary plugin on or off in the bootstrap answer.' },

  // C9 Menu (history and usage)
  { id: 'c9-filled', screenId: 'C9', screen: 'Menu (history)', label: 'History filled', path: '/chat/chat-1', session: 'active' },
  { id: 'c9-empty', screenId: 'C9', screen: 'Menu (history)', label: 'Empty history', path: '/chat', session: 'active', flags: ['history-empty'] },
  { id: 'c9-sections-folded', screenId: 'C9', screen: 'Menu (history)', label: 'Patients and Evidence folded', path: '/chat/chat-1', session: 'active', flags: ['menu-sections-folded'] },
  { id: 'c9-collapsed', screenId: 'C9', screen: 'Menu (history)', label: 'Menu collapsed to icons', path: '/chat/chat-1', session: 'active', flags: ['menu-collapsed'], note: 'Wide screens only. The conversation widens to use the room.' },
  { id: 'c9-collapsed-patient', screenId: 'C9', screen: 'Menu (history)', label: 'Menu collapsed, patient chat', path: '/patients/ravi-kumar/chat/pchat-ravi-kumar-c1', session: 'active', flags: ['menu-collapsed'] },
  { id: 'c9-loading', screenId: 'C9', screen: 'Menu (history)', label: 'Loading history', path: '/chat', session: 'active', answers: { 'GET /conversations': 'slow' } },
  { id: 'c9-row-menu', screenId: 'C9', screen: 'Menu (history)', label: 'Chat row menu', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-sidebar-chat-link.is-active .doctors-sidebar-chat-menu-trigger' }] },
  { id: 'c9-rename', screenId: 'C9', screen: 'Menu (history)', label: 'Renaming a chat', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-sidebar-chat-link.is-active .doctors-sidebar-chat-menu-trigger' }, { click: '.doctors-sidebar-chat-menu-item' }] },
  { id: 'c9-delete', screenId: 'C9', screen: 'Menu (history)', label: 'Delete a chat: confirm', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-sidebar-chat-link.is-active .doctors-sidebar-chat-menu-trigger' }, { click: '.doctors-sidebar-chat-menu-item.is-danger' }] },

  // S8 Confirm dialog / T8 Log out
  { id: 't8-menu', screenId: 'T8', screen: 'Log out', label: 'Account menu open', path: '/chat', session: 'active', steps: [{ click: '.doctors-profile-trigger' }] },
  { id: 't8-confirm', screenId: 'T8', screen: 'Log out', label: 'Confirm', path: '/chat', session: 'active', steps: [{ click: '.doctors-profile-trigger' }, { click: '.doctors-profile-menu-item:last-child' }] },

  // T10 Usage. Opened from the account menu. Production's usage figures, in a dialog.
  { id: 't10-credits', screenId: 'T10', screen: 'Usage', label: 'Team, available and used credits', path: '/chat', session: 'active', steps: [{ click: '.doctors-profile-trigger' }, { click: '[data-testid="doctors-profile-usage"]' }] },
  { id: 't10-over', screenId: 'T10', screen: 'Usage', label: 'Over limit', path: '/chat', session: 'active', flags: ['credits-over'], steps: [{ click: '.doctors-profile-trigger' }, { click: '[data-testid="doctors-profile-usage"]' }] },
  { id: 't10-none', screenId: 'T10', screen: 'Usage', label: 'No credits allocated yet', path: '/chat', session: 'active', flags: ['credits-none'], steps: [{ click: '.doctors-profile-trigger' }, { click: '[data-testid="doctors-profile-usage"]' }] },
  { id: 't10-inactive', screenId: 'T10', screen: 'Usage', label: "Team's subscription not active", path: '/chat', session: 'active', flags: ['credits-inactive'], steps: [{ click: '.doctors-profile-trigger' }, { click: '[data-testid="doctors-profile-usage"]' }] },
  { id: 't10-expired', screenId: 'T10', screen: 'Usage', label: 'Allocation expired', path: '/chat', session: 'active', flags: ['credits-expired'], steps: [{ click: '.doctors-profile-trigger' }, { click: '[data-testid="doctors-profile-usage"]' }] },
  { id: 't10-unmetered', screenId: 'T10', screen: 'Usage', label: 'Unmetered', path: '/chat', session: 'active', flags: ['credits-unmetered'], steps: [{ click: '.doctors-profile-trigger' }, { click: '[data-testid="doctors-profile-usage"]' }] },
  { id: 't10-gaps', screenId: 'T10', screen: 'Usage', label: 'Some usage not fully measured', path: '/chat', session: 'active', flags: ['credits-gaps'], steps: [{ click: '.doctors-profile-trigger' }, { click: '[data-testid="doctors-profile-usage"]' }] },
]

const FILE_INPUT: string = '.doctors-composer-file-input'
const PDF = { name: 'Echo_report_2026-10-14.pdf', size: 1_240_000 }
const DOCX = { name: 'Renal_panel_Nov.docx', size: 482_000 }
const JPG = { name: 'ECG_scan.jpg', size: 2_100_000 }
const OPEN_FILES: DemoStep = { click: '.doctors-chat-topbar-action' }
const OPEN_SEARCH: DemoStep = { click: '.doctors-sidebar-evidence .doctors-sidebar-search' }

const CHAT_MORE: DemoScenario[] = [
  { id: 'c1-attachment', screenId: 'C1', screen: 'New chat', label: 'With attachment', path: '/chat', session: 'active', steps: [{ attach: FILE_INPUT, files: [PDF] }, { wait: 1800 }, { fill: '.doctors-composer-input', value: 'What does this echo report change in management?' }] },
  { id: 'c1-offline', screenId: 'C1', screen: 'New chat', label: 'Offline', path: '/chat', session: 'active', flags: ['offline'] },
  { id: 'c2-jump', screenId: 'C2', screen: 'Conversation', label: 'Scrolled up, jump to latest', path: '/chat/chat-1', session: 'active', steps: [{ wait: 600 }, { scrollTo: '.doctors-chat-active-body', top: 0 }] },

  { id: 'c2-followup', screenId: 'C2', screen: 'Conversation', label: 'Follow-up turn', path: '/chat/chat-1', session: 'active', steps: [{ wait: 600 }, { scrollTo: '.doctors-chat-active-body', fraction: 1 }] },
  { id: 'c2-mobile-1', screenId: 'C2', screen: 'Conversation', label: 'Mobile: scrolled to the answer and key points', path: '/chat/chat-2', session: 'active', steps: [{ wait: 600 }, { scrollTo: '.doctors-chat-active-body', fraction: 0.2 }], note: 'Open at phone width.' },
  { id: 'c2-mobile-2', screenId: 'C2', screen: 'Conversation', label: 'Mobile: scrolled to the key points and table', path: '/chat/chat-2', session: 'active', steps: [{ wait: 600 }, { scrollTo: '.doctors-chat-active-body', fraction: 0.5 }], note: 'Open at phone width.' },
  { id: 'c2-mobile-3', screenId: 'C2', screen: 'Conversation', label: 'Mobile: scrolled to the table and cautions', path: '/chat/chat-2', session: 'active', steps: [{ wait: 600 }, { scrollTo: '.doctors-chat-active-body', fraction: 0.8 }], note: 'Open at phone width.' },
  { id: 'c2-mobile-4', screenId: 'C2', screen: 'Conversation', label: 'Mobile: scrolled to the end, sources and follow-ups', path: '/chat/chat-2', session: 'active', steps: [{ wait: 600 }, { scrollTo: '.doctors-chat-active-body', fraction: 1 }], note: 'Open at phone width.' },

  // C14 Disclaimer
  { id: 'c14-disclaimer', screenId: 'C14', screen: 'Disclaimer', label: 'Full text', path: '/disclaimer', session: 'active', note: 'Draft wording from the design. Needs the approved legal text.' },

  // C3 Conversation files panel
  { id: 'c3-docs', screenId: 'C3', screen: 'Conversation files panel', label: 'Documents', path: '/chat/chat-2', session: 'active', flags: ['attached'], steps: [OPEN_FILES] },
  { id: 'c3-uploading', screenId: 'C3', screen: 'Conversation files panel', label: 'Uploading and failed', path: '/chat/chat-2', session: 'active', flags: ['attached', 'upload-fail-1', 'upload-stall-2'], steps: [OPEN_FILES, { attach: '.doctors-dropzone-input', files: [{ name: 'Clinic_notes.txt', size: 14_000 }] }, { wait: 1600 }, { attach: '.doctors-dropzone-input', files: [PDF] }] },
  { id: 'c3-empty', screenId: 'C3', screen: 'Conversation files panel', label: 'No documents yet', path: '/chat/chat-1', session: 'active', steps: [OPEN_FILES] },
  { id: 'c3-sources', screenId: 'C3', screen: 'Conversation files panel', label: 'Sources', path: '/chat/chat-2', session: 'active', flags: ['attached'], steps: [OPEN_FILES, { click: '.doctors-docs-tab:nth-child(2)' }], note: 'The server does not send a separate sources list today, so this tab shows its empty state.' },

  // C6 Composer
  { id: 'c6-long', screenId: 'C6', screen: 'Composer', label: 'Several lines', path: '/chat/chat-2', session: 'active', steps: [{ fill: '.doctors-composer-input', value: 'A 72-year-old woman with permanent atrial fibrillation, CKD stage 3b (eGFR 38) and a previous GI bleed is on apixaban 5 mg twice daily.\nShe now needs a dental extraction and her dentist asks whether to stop the anticoagulant.\nWhat do the guidelines say about peri-procedural management, and does the dose need to change for her kidney function?' }] },
  { id: 'c6-several', screenId: 'C6', screen: 'Composer', label: 'Several attachments', path: '/chat/chat-2', session: 'active', steps: [{ attach: FILE_INPUT, files: [PDF, DOCX, JPG] }] },
  { id: 'c6-uploading', screenId: 'C6', screen: 'Composer', label: 'Uploading', path: '/chat/chat-2', session: 'active', flags: ['upload-stall'], steps: [{ attach: FILE_INPUT, files: [PDF] }] },
  { id: 'c6-failed', screenId: 'C6', screen: 'Composer', label: 'Upload failed', path: '/chat/chat-2', session: 'active', flags: ['upload-fail'], steps: [{ attach: FILE_INPUT, files: [PDF] }] },
  { id: 'c6-drag', screenId: 'C6', screen: 'Composer', label: 'Dragging a file over', path: '/chat/chat-2', session: 'active', steps: [{ dragOver: '.doctors-composer-shell' }] },
  { id: 'c6-scan', screenId: 'C6', screen: 'Composer', label: 'Refused: scanned PDF too long', path: '/chat/chat-2', session: 'active', flags: ['upload-scan-limit'], steps: [{ attach: FILE_INPUT, files: [{ name: 'Discharge_summary_scan.pdf', size: 18_400_000 }] }] },
  { id: 'c6-too-large', screenId: 'C6', screen: 'Composer', label: 'Refused: file too large', path: '/chat/chat-2', session: 'active', steps: [{ attach: FILE_INPUT, files: [{ name: 'Full_case_file.pdf', size: 63_000_000 }] }] },
  { id: 'c6-wrong-type', screenId: 'C6', screen: 'Composer', label: 'Refused: file type', path: '/chat/chat-2', session: 'active', steps: [{ attach: FILE_INPUT, files: [{ name: 'Lab_results.xlsx', size: 120_000 }] }] },
  { id: 'c6-budget-out', screenId: 'C6', screen: 'Composer', label: 'Budget used up', path: '/chat/chat-6', session: 'active', flags: ['credits-over'] },
  { id: 'c6-budget-none', screenId: 'C6', screen: 'Composer', label: 'No budget available', path: '/chat/chat-6', session: 'active', flags: ['credits-none'] },
  { id: 'c6-in-progress', screenId: 'C6', screen: 'Composer', label: 'Answer in progress', path: '/chat/chat-2', session: 'active', flags: ['question-only', 'stream-thinking'], steps: ask(QUESTION_2) },

  // C11 Search
  { id: 'c11-open', screenId: 'C11', screen: 'Search chats', label: 'Open, recent chats', path: '/chat', session: 'active', steps: [OPEN_SEARCH] },
  { id: 'c11-results', screenId: 'C11', screen: 'Search chats', label: 'Results', path: '/chat', session: 'active', steps: [OPEN_SEARCH, { fill: '.doctors-search-input', value: 'CKD' }] },
  { id: 'c11-searching', screenId: 'C11', screen: 'Search chats', label: 'Searching', path: '/chat', session: 'active', answers: { 'GET /search': 'slow' }, steps: [OPEN_SEARCH, { fill: '.doctors-search-input', value: 'CKD' }] },
  { id: 'c11-none', screenId: 'C11', screen: 'Search chats', label: 'No results', path: '/chat', session: 'active', steps: [OPEN_SEARCH, { fill: '.doctors-search-input', value: 'zzz' }] },
]

const SETTINGS_AND_SHELL: DemoScenario[] = [
  // T2 Profile
  { id: 't2-view', screenId: 'T2', screen: 'Profile', label: 'View', path: '/settings', session: 'active' },
  { id: 't2-editing', screenId: 'T2', screen: 'Profile', label: 'Editing', path: '/settings', session: 'active', steps: [{ fill: '#settings-full-name', value: 'Dr. Priya S. Sharma' }] },
  { id: 't2-error', screenId: 'T2', screen: 'Profile', label: 'Field errors', path: '/settings', session: 'active', steps: [{ fill: '#settings-full-name', value: '' }, { fill: '#settings-phone', value: '98765' }, { submit: '.doctors-settings-form' }] },
  { id: 't2-saving', screenId: 'T2', screen: 'Profile', label: 'Saving', path: '/settings', session: 'active', answers: { [PROFILE]: 'slow' }, steps: [{ fill: '#settings-full-name', value: 'Dr. Priya S. Sharma' }, { submit: '.doctors-settings-form' }] },
  { id: 't2-saved', screenId: 'T2', screen: 'Profile', label: 'Saved', path: '/settings', session: 'active', steps: [{ fill: '#settings-full-name', value: 'Dr. Priya S. Sharma' }, { submit: '.doctors-settings-form' }] },
  { id: 't2-appearance', screenId: 'T2', screen: 'Profile', label: 'Appearance: dark', path: '/settings#appearance', session: 'active', steps: [{ click: '.doctors-settings-appearance-option:nth-child(3)' }] },

  // T5 Subscription
  { id: 't5-active', screenId: 'T5', screen: 'Subscription', label: 'Active', path: '/settings#subscription', session: 'active' },
  { id: 't5-none', screenId: 'T5', screen: 'Subscription', label: 'No active access', path: '/settings#subscription', session: 'active', flags: ['no-grant'] },

  // T9 Legal and about
  { id: 't9-list', screenId: 'T9', screen: 'Legal and about', label: 'List', path: '/settings#legal', session: 'active' },
  { id: 't9-terms', screenId: 'T9', screen: 'Legal and about', label: 'Terms', path: '/terms-and-conditions', session: 'active' },
  { id: 't9-privacy', screenId: 'T9', screen: 'Legal and about', label: 'Privacy', path: '/privacy-policy', session: 'active' },

  // S3 No connection
  { id: 's3-offline', screenId: 'S3', screen: 'No connection', label: 'Offline banner (chat, composer disabled)', path: '/chat/chat-1', session: 'active', flags: ['offline'] },
  { id: 's3-back', screenId: 'S3', screen: 'No connection', label: 'Back online', path: '/chat/chat-1', session: 'active', flags: ['offline', 'back-online'] },

  // S4 Error pages
  { id: 's4-404', screenId: 'S4', screen: 'Error pages', label: 'Page not found (404)', path: '/this-page-does-not-exist', session: 'active' },
  { id: 's4-chat', screenId: 'S4', screen: 'Error pages', label: 'Conversation not found', path: '/chat/does-not-exist', session: 'active', answers: { 'GET /conversations/does-not-exist': { status: 404, code: 'conversation_not_found', message: 'Conversation not found' } } },
  { id: 's4-patient', screenId: 'S4', screen: 'Error pages', label: 'Patient not found', path: '/patients/nobody', session: 'active' },
  { id: 's4-generic', screenId: 'S4', screen: 'Error pages', label: 'Something went wrong (conversation could not load)', path: '/chat/chat-1', session: 'active', answers: { 'GET /conversations/chat-1': { status: 500, code: 'server_error', message: 'Server error' } } },

  { id: 's4-server', screenId: 'S4', screen: 'Error pages', label: 'Server unavailable', path: '/chat', session: 'active', answers: { 'GET /onboarding/bootstrap': { status: 503, code: 'service_unavailable', message: 'Service unavailable' } } },

  // S5 Session expired
  { id: 's5-expired', screenId: 'S5', screen: 'Session expired', label: 'Signed out dialog', path: '/chat/chat-1', session: 'active', flags: ['session-expires'] },

  // S8 Confirm dialog
  { id: 's8-logout', screenId: 'S8', screen: 'Confirm dialog', label: 'Normal (log out)', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-profile-trigger' }, { click: 'button.doctors-profile-menu-item:last-of-type' }] },
  { id: 's8-reload', screenId: 'S8', screen: 'Confirm dialog', label: 'Reload while an answer is being written', path: '/chat/chat-1', session: 'active', flags: ['question-only', 'stream-waiting'], steps: [...ask(QUESTION_1), { wait: 700 }, { key: 'r', ctrl: true }] },
  { id: 's8-delete-report', screenId: 'S8', screen: 'Confirm dialog', label: 'Destructive (delete a report)', path: '/patients/ravi-kumar', session: 'active', steps: [{ click: '#patient-tab-reports' }, { click: '.doctors-report-row-delete' }] },

  // S7 Toast
  { id: 's7-success', screenId: 'S7', screen: 'Toast', label: 'Success', path: '/chat/chat-1', session: 'active', steps: [{ wait: 400 }, { click: '.doctors-message-copy' }] },
  { id: 's7-error', screenId: 'S7', screen: 'Toast', label: 'Error, with Retry', path: '/patients/ravi-kumar', session: 'active', answers: { 'DELETE /patients/ravi-kumar/reports/r1': { status: 500, code: 'server_error', message: 'Server error' } }, steps: [{ click: '#patient-tab-reports' }, { click: '.doctors-report-row-delete' }, { wait: 300 }, { click: '.doctors-confirm-accept' }] },
]

// ── Patients ───────────────────────────────────────────────────────────
const RAVI: string = '/patients/ravi-kumar'
const RAVI_CHAT: string = `${RAVI}/chat/pchat-ravi-kumar-c1`
const REPORTS_TAB: DemoStep = { click: '#patient-tab-reports' }
const VISITS_TAB: DemoStep = { click: '#patient-tab-visits' }
const REPORT_INPUT: string = '.doctors-patient-file-input'
const ECHO: { name: string; size: number } = { name: 'Echocardiogram_2026-11-20.pdf', size: 2_400_000 }
const START_RECORDING: DemoStep[] = [{ click: '.doctors-transcribe-button' }, { wait: 200 }, { click: '.doctors-transcribe-primary' }]
const TRANSCRIBE_CALL: string = 'POST /patients/ravi-kumar/transcriptions'
const LIVE_TEXT_NOTE: string =
  'The text shown while recording is sample text. The real build shows it only if the server sends text while listening; otherwise the panel says "Listening…".'
const PATIENT_QUESTION: string =
  "Ravi's HbA1c has jumped from 7.3% to 7.8% in the last 3 months. Should I escalate therapy now, or wait and try lifestyle first given he's been on holiday?"

const PATIENTS: DemoScenario[] = [
  // P1 Patients list
  { id: 'p1-list', screenId: 'P1', screen: 'Patients list', label: 'List', path: '/patients', session: 'active' },
  { id: 'p1-many', screenId: 'P1', screen: 'Patients list', label: 'More patients than the menu shows', path: '/patients', session: 'active', flags: ['patients-many'], note: 'Twelve patients. The menu still lists five under Recent; the rest are reached through See all and Search patients.' },
  { id: 'p1-empty', screenId: 'P1', screen: 'Patients list', label: 'No patients yet', path: '/patients', session: 'active', flags: ['patients-empty'] },
  { id: 'p1-loading', screenId: 'P1', screen: 'Patients list', label: 'Loading', path: '/patients', session: 'active', answers: { 'GET /patients': 'slow' } },
  { id: 'p1-search-open', screenId: 'P1', screen: 'Patients list', label: 'Search patients: open', path: '/patients', session: 'active', steps: [{ click: '.doctors-patients-search' }] },
  { id: 'p1-search-results', screenId: 'P1', screen: 'Patients list', label: 'Search patients: results', path: '/patients', session: 'active', steps: [{ click: '.doctors-patients-search' }, { fill: '.doctors-search-input', value: 'ra' }] },
  { id: 'p1-search-none', screenId: 'P1', screen: 'Patients list', label: 'Search patients: no match', path: '/patients', session: 'active', steps: [{ click: '.doctors-patients-search' }, { fill: '.doctors-search-input', value: 'sharma' }] },

  // P2 New patient
  { id: 'p2-form', screenId: 'P2', screen: 'New patient', label: 'Form', path: '/patients/new', session: 'active' },
  { id: 'p2-errors', screenId: 'P2', screen: 'New patient', label: 'Field errors', path: '/patients/new', session: 'active', steps: [{ submit: '.doctors-patient-new-card' }] },
  { id: 'p2-saving', screenId: 'P2', screen: 'New patient', label: 'Saving', path: '/patients/new', session: 'active', answers: { 'POST /patients': 'slow' }, steps: [{ fill: '#patient-name', value: 'Ravi Kumar' }, { fill: '#patient-age', value: '58' }, { fill: '#patient-mrn', value: '10442' }, { fill: '#patient-conditions', value: 'Type 2 Diabetes, Hypertension, CKD Stage 3' }, { submit: '.doctors-patient-new-card' }] },

  // P3 Patient detail
  { id: 'p3-chats', screenId: 'P3', screen: 'Patient detail', label: 'Chats tab', path: RAVI, session: 'active' },
  { id: 'p3-reports', screenId: 'P3', screen: 'Patient detail', label: 'Reports tab', path: RAVI, session: 'active', steps: [REPORTS_TAB] },
  { id: 'p3-visits', screenId: 'P3', screen: 'Patient detail', label: 'Visit notes tab', path: RAVI, session: 'active', steps: [VISITS_TAB] },
  { id: 'p3-reports-empty', screenId: 'P3', screen: 'Patient detail', label: 'Reports empty', path: RAVI, session: 'active', flags: ['reports-empty'], steps: [REPORTS_TAB] },
  { id: 'p3-visits-empty', screenId: 'P3', screen: 'Patient detail', label: 'Visit notes empty', path: RAVI, session: 'active', flags: ['visits-empty'], steps: [VISITS_TAB] },
  { id: 'p3-chats-empty', screenId: 'P3', screen: 'Patient detail', label: 'Chats empty', path: RAVI, session: 'active', flags: ['chats-empty'] },

  // P4 Edit patient
  { id: 'p4-edit', screenId: 'P4', screen: 'Edit patient', label: 'Form', path: RAVI, session: 'active', steps: [{ click: '.doctors-patient-edit' }] },

  // P5 Report upload
  { id: 'p5-uploading', screenId: 'P5', screen: 'Report upload', label: 'Uploading', path: RAVI, session: 'active', flags: ['upload-stall'], steps: [REPORTS_TAB, { attach: REPORT_INPUT, files: [ECHO] }] },
  { id: 'p5-reading', screenId: 'P5', screen: 'Report upload', label: 'Reading the report', path: RAVI, session: 'active', flags: ['report-reading'], steps: [REPORTS_TAB, { attach: REPORT_INPUT, files: [ECHO] }] },
  { id: 'p5-failed', screenId: 'P5', screen: 'Report upload', label: 'Failed, with Retry', path: RAVI, session: 'active', flags: ['upload-fail'], steps: [REPORTS_TAB, { attach: REPORT_INPUT, files: [ECHO] }] },
  { id: 'p5-refused', screenId: 'P5', screen: 'Report upload', label: 'Refused: wrong type or too large', path: RAVI, session: 'active', steps: [REPORTS_TAB, { attach: REPORT_INPUT, files: [{ name: 'Hospital_PACS_export.zip', size: 8_000_000 }] }] },
  { id: 'p5-delete', screenId: 'P5', screen: 'Report upload', label: 'Delete confirm', path: RAVI, session: 'active', steps: [REPORTS_TAB, { click: '.doctors-report-row-delete' }] },

  // P6 Report viewer
  { id: 'p6-pdf', screenId: 'P6', screen: 'Report viewer', label: 'PDF', path: RAVI, session: 'active', steps: [REPORTS_TAB, { click: '.doctors-report-row.is-openable' }], note: 'The page inside the viewer is a stand-in. The real viewer shows the stored file.' },
  { id: 'p6-image', screenId: 'P6', screen: 'Report viewer', label: 'Image', path: RAVI, session: 'active', steps: [REPORTS_TAB, { click: '.doctors-report-row.is-openable:nth-child(3)' }], note: 'The picture inside the viewer is a stand-in. The real viewer shows the stored file.' },
  { id: 'p6-loading', screenId: 'P6', screen: 'Report viewer', label: 'Loading', path: RAVI, session: 'active', flags: ['report-file-slow'], steps: [REPORTS_TAB, { click: '.doctors-report-row.is-openable' }] },
  { id: 'p6-failed', screenId: 'P6', screen: 'Report viewer', label: 'Failed', path: RAVI, session: 'active', flags: ['report-file-fail'], steps: [REPORTS_TAB, { click: '.doctors-report-row.is-openable' }] },

  // P7 Add visit note
  { id: 'p7-add', screenId: 'P7', screen: 'Add visit note', label: 'Empty', path: RAVI, session: 'active', steps: [VISITS_TAB, { click: '.doctors-patient-add' }] },
  { id: 'p7-delete', screenId: 'P7', screen: 'Add visit note', label: 'Delete confirm', path: RAVI, session: 'active', steps: [VISITS_TAB, { click: '.doctors-patient-visit .doctors-patient-row-delete' }] },

  // P8 Patient chat
  { id: 'p8-chat', screenId: 'P8', screen: 'Patient chat', label: 'With patient context', path: RAVI_CHAT, session: 'active' },

  // P11 Transcribe a consultation
  { id: 'p11-permission', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Microphone permission', path: RAVI, session: 'active', steps: [{ click: '.doctors-transcribe-button' }] },
  { id: 'p11-denied', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Microphone blocked', path: RAVI, session: 'active', flags: ['mic-denied'], steps: START_RECORDING },
  { id: 'p11-recording', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Recording', path: RAVI, session: 'active', steps: START_RECORDING, note: LIVE_TEXT_NOTE },
  { id: 'p11-paused', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Paused', path: RAVI, session: 'active', steps: [...START_RECORDING, { wait: 2200 }, { click: '.doctors-transcribe-secondary.is-small' }], note: LIVE_TEXT_NOTE },
  { id: 'p11-minimised', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Minimised', path: RAVI, session: 'active', steps: [...START_RECORDING, { wait: 600 }, { click: '.doctors-transcribe-minimise' }] },
  { id: 'p11-processing', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Turning into text', path: RAVI, session: 'active', answers: { [TRANSCRIBE_CALL]: 'slow' }, steps: [...START_RECORDING, { wait: 1200 }, { click: '.doctors-transcribe-primary.is-small' }] },
  { id: 'p11-failed', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Failed', path: RAVI, session: 'active', answers: { [TRANSCRIBE_CALL]: { status: 502, code: 'transcription_failed', message: 'Transcription failed' } }, steps: [...START_RECORDING, { wait: 1200 }, { click: '.doctors-transcribe-primary.is-small' }] },
  { id: 'p11-review', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Review before saving', path: RAVI, session: 'active', steps: [...START_RECORDING, { wait: 1200 }, { click: '.doctors-transcribe-primary.is-small' }] },
  { id: 'p11-discard', screenId: 'P11', screen: 'Transcribe a consultation', label: 'Discard confirm', path: RAVI, session: 'active', steps: [...START_RECORDING, { wait: 1200 }, { click: '.doctors-transcribe-ghost' }] },

  // P15 Report reading failed
  { id: 'p15-unreadable', screenId: 'P15', screen: 'Report reading failed', label: 'Could not read this file', path: RAVI, session: 'active', flags: ['report-unreadable'], steps: [REPORTS_TAB] },

  // P16 Patient context
  { id: 'p16-context', screenId: 'P16', screen: 'Patient context', label: 'Default', path: RAVI_CHAT, session: 'active', steps: [{ click: '.doctors-patient-strip-view' }] },
  { id: 'p16-empty', screenId: 'P16', screen: 'Patient context', label: 'Empty patient', path: RAVI_CHAT, session: 'active', flags: ['patient-bare'], steps: [{ click: '.doctors-patient-strip-view' }] },

  { id: 'p16-note', screenId: 'P16', screen: 'Patient context', label: 'Visit note opened over the chat', path: RAVI_CHAT, session: 'active', steps: [{ click: '.doctors-patient-strip-view' }, { click: '.doctors-patient-context-visit .doctors-patient-context-link' }] },
  { id: 'p16-report', screenId: 'P16', screen: 'Patient context', label: 'Report opened over the chat', path: RAVI_CHAT, session: 'active', steps: [{ click: '.doctors-patient-strip-view' }, { click: '.doctors-patient-context-reports button' }] },

  // P17 to P19 Patient chat states
  { id: 'p17-empty', screenId: 'P17', screen: 'Patient chat empty', label: 'New chat', path: `${RAVI}/chat/pchat-ravi-kumar-new`, session: 'active' },
  { id: 'p18-waiting', screenId: 'P18', screen: 'Patient chat waiting', label: 'Waiting', path: RAVI_CHAT, session: 'active', flags: ['question-only', 'stream-waiting'], steps: ask(PATIENT_QUESTION) },
  { id: 'p19-failed', screenId: 'P19', screen: 'Patient chat failed', label: 'Failed, with Retry', path: RAVI_CHAT, session: 'active', flags: ['failed'] },

  // P21 Delete patient
  { id: 'p21-delete', screenId: 'P21', screen: 'Delete patient', label: 'Confirm', path: RAVI, session: 'active', steps: [{ click: '.doctors-patient-edit' }, { click: '.doctors-patient-edit-delete button' }] },

  // P22 Edit visit note
  { id: 'p22-edit', screenId: 'P22', screen: 'Edit visit note', label: 'Form', path: RAVI, session: 'active', steps: [VISITS_TAB, { click: '.doctors-patient-visit-edit' }] },

  // P23 Patient pop-up
  { id: 'p23-chats', screenId: 'P23', screen: 'Patient pop-up', label: 'Chats', path: '/chat/chat-1', session: 'active', steps: [{ click: '.doctors-sidebar-patient' }] },
  { id: 'p23-empty', screenId: 'P23', screen: 'Patient pop-up', label: 'No chats yet', path: '/chat/chat-1', session: 'active', flags: ['chats-empty'], steps: [{ click: '.doctors-sidebar-patient' }] },
]

export const DEMO_SCENARIO_GROUPS: DemoScenarioGroup[] = [
  { area: 'Sign-in and onboarding', scenarios: SIGN_IN_AND_ONBOARDING },
  { area: 'Chat', scenarios: [...CHAT, ...CHAT_MORE] },
  { area: 'Patients', scenarios: PATIENTS },
  { area: 'Settings and app shell', scenarios: SETTINGS_AND_SHELL },
]

export const DEMO_SCENARIOS: DemoScenario[] = DEMO_SCENARIO_GROUPS.flatMap(
  (group: DemoScenarioGroup): DemoScenario[] => group.scenarios,
)

/**
 * What each state needs from the server, for whoever wires this build to the
 * real API:
 *   'api'   reads an answer the server already gives today.
 *   'front' needs nothing from the server: the screen does it by itself.
 *   'check' depends on a particular server code or message. Confirm the server
 *           sends it the way the sample server does.
 */
export type DemoBacking = 'api' | 'front' | 'check'

const FRONT_ONLY: ReadonlySet<string> = new Set<string>([
  'a1-email-error', 'a1-signing-in', 'a1-offline', 'a1-google',
  'a2-email-error', 'a2-sending',
  'a9-checking', 'a9-short', 'a9-mismatch', 'a9-saving',
  'a3-errors', 'a3-creating', 'a3-google',
  'a8-empty', 'a8-short', 'a8-mismatch', 'a8-saving',
  'a6-errors', 'a6-saving',
  'a5-empty', 'a5-entered', 'a5-checking',
  'c1-typing', 'c1-first-time', 'c1-modes', 'c1-attachment', 'c1-offline',
  'c2-jump', 'c2-mobile-1', 'c2-mobile-2', 'c2-mobile-3', 'c2-mobile-4',
  'c9-collapsed', 'c9-loading', 'c9-row-menu', 'c9-rename', 'c9-delete',
  't8-menu', 't8-confirm',
  'c14-disclaimer',
  'c6-long', 'c6-several', 'c6-drag', 'c6-too-large', 'c6-wrong-type', 'c6-in-progress',
  'c11-open', 'c11-searching',
  't2-editing', 't2-error', 't2-saving', 't2-appearance',
  't9-list', 't9-terms', 't9-privacy',
  's3-offline', 's3-back', 's4-404', 's8-logout', 's8-reload', 's7-success',
])

const NEEDS_CHECK: ReadonlyMap<string, string> = new Map<string, string>([
  ['a1-wrong', 'Shown when sign-in is refused with code invalid_credentials.'],
  ['a1-google-only', 'Shown when sign-in is refused with code password_login_unavailable (the account was made with Google and has no password). The screen shows the message the server sends.'],
  ['a2-error', 'Shown when the reset email request fails.'],
  ['a9-expired', 'Shown when the reset link check is refused (code invalid_or_expired_password_reset_token).'],
  ['a3-exists', 'Shown when registration is refused with code email_already_registered.'],
  ['a5-invalid', 'Shown for code access_code_not_found.'],
  ['a5-expired', 'Shown for code expired_access_code.'],
  ['a5-used-up', 'Shown for code access_code_fully_redeemed.'],
  ['a5-inactive', 'Shown for code inactive_access_code.'],
  ['a5-redeemed', 'Shown for code duplicate_email_redemption.'],
  ['c2-waiting', 'The friendly status words are matched to the status messages the stream sends (lib/doctorsStatusWords.ts). Check the list against the live messages.'],
  ['c2-thinking', 'The friendly status words are matched to the status messages the stream sends (lib/doctorsStatusWords.ts). Check the list against the live messages.'],
  ['c2-reading', 'Shown while the stream reports it is reading attached documents. Check the status message it matches.'],
  ['c2-failed', 'Shown when a saved answer has status failed. Retry asks the same question again.'],
  ['c2-non-medical', 'The server returns its own reply for a non-medical question; this is how that reply looks.'],
  ['c15-failed', 'Shown when the summary settles with status failed.'],
  ['c15-off', 'The server switches the summary plugin on or off in the bootstrap answer.'],
  ['c6-budget-out', 'Shown when credit accounting is enforced and the usage answer says the doctor has no credits left (available credits at or below zero, or is_over_limit). The server refuses the next question with insufficient_credits.'],
  ['c6-budget-none', 'Shown when credit accounting is enforced and the allocation state is not_allocated, inactive_subscription or expired. The server refuses the next question with no_active_credit_allocation.'],
  ['c3-uploading', 'The failed row shows the message the server sends when an upload is refused.'],
  ['c6-failed', 'Shows the message the server sends when an upload is refused.'],
  ['c6-scan', 'Shown for upload refusal code scanned_pdf_too_large. The screen shows the message the server sends.'],
  ['s4-chat', 'Shown when a conversation is refused with status 404.'],
  ['s4-generic', 'Shown when a conversation fails to load with a server error.'],
  ['s4-server', 'Shown when the bootstrap call fails with a server error or cannot be reached.'],
  ['s5-expired', 'Shown when the server refuses the session and the refresh also fails (status 401).'],
  ['t5-none', 'Shown when the bootstrap answer has no access grant.'],
])

/** Every patient screen waits on the same thing. */
const PATIENT_LAYER_NOTE: string =
  'Patient layer. The server side is not built yet; the calls here are the screen\'s working assumption.'

function isPatientState(scenario: DemoScenario): boolean {
  return scenario.screenId.startsWith('P')
}

export function backingFor(scenario: DemoScenario): DemoBacking {
  if (NEEDS_CHECK.has(scenario.id) || isPatientState(scenario)) return 'check'
  return FRONT_ONLY.has(scenario.id) ? 'front' : 'api'
}

/** The note for a state: its own, or what to confirm with the server. */
export function noteFor(scenario: DemoScenario): string | undefined {
  return NEEDS_CHECK.get(scenario.id) ?? scenario.note ?? (isPatientState(scenario) ? PATIENT_LAYER_NOTE : undefined)
}
