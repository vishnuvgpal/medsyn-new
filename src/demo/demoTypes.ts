/** Who is using the app when a state opens. */
export type DemoSession =
  | 'out' // not signed in
  | 'new' // signed in, profile not filled in
  | 'no-access' // profile done, no access code yet
  | 'active' // full access

/** How the sample server answers one call. */
export type DemoAnswer =
  | 'ok'
  | 'slow' // never answers, so the "working" state stays on screen
  | 'offline' // the call never reaches the server
  | { status: number; code: string; message: string }

/** One thing the autopilot does on the page, so a state shows without typing. */
export type DemoStep =
  | { fill: string; value: string }
  | { click: string }
  | { submit: string }
  | { wait: number }
  /** Pick sample files in a file input. `size` is in bytes; the content is empty. */
  | { attach: string; files: Array<{ name: string; size: number }> }
  /** Hold a file over a drop area. */
  | { dragOver: string }
  /** Scroll an area to a position: pixels from its top, or a share of its full height (0 to 1). */
  | { scrollTo: string; top?: number; fraction?: number }
  /** Press a key on the page, for example Ctrl+R. */
  | { key: string; ctrl?: boolean }

export interface DemoScenario {
  /** Used in the address: ?demo=<id> */
  id: string
  /** Register ID, for example A1 or C2. */
  screenId: string
  screen: string
  label: string
  /** Path inside the app, for example /login. */
  path: string
  session: DemoSession
  /** Overrides keyed by "METHOD /path", for example "POST /auth/email-password/login". */
  answers?: Record<string, DemoAnswer>
  steps?: DemoStep[]
  /** A different successful answer for a call, keyed the same way as `answers`. */
  payloads?: Record<string, unknown>
  /** Switches read by the sample data, for example 'history-empty' or 'stream-thinking'. */
  flags?: string[]
  /** Free text shown on the states page (for example: waiting on the limits work). */
  note?: string
}

export interface DemoScenarioGroup {
  area: string
  scenarios: DemoScenario[]
}
