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

export const DEMO_SCENARIO_GROUPS: DemoScenarioGroup[] = [
  { area: 'Sign-in and onboarding', scenarios: SIGN_IN_AND_ONBOARDING },
]

export const DEMO_SCENARIOS: DemoScenario[] = DEMO_SCENARIO_GROUPS.flatMap(
  (group: DemoScenarioGroup): DemoScenario[] => group.scenarios,
)
