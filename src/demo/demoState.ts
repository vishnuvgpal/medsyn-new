// What the sample server remembers between page loads (per browser tab).
import type { DemoScenario, DemoSession } from '@/demo/demoTypes'
import { DEMO_SCENARIOS } from '@/demo/demoScenarios'

const STORAGE_KEY: string = 'medask-demo'

interface StoredDemoState {
  scenarioId: string | null
  session: DemoSession
}

function read(): StoredDemoState {
  try {
    const raw: string | null = sessionStorage.getItem(STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw) as StoredDemoState
    }
  } catch {
    // Fall through to the default.
  }
  return { scenarioId: null, session: 'active' }
}

let current: StoredDemoState = read()

function write(): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Storage unavailable: the state lasts for this page only.
  }
}

/** Read `?demo=<id>` from the address once, at startup. */
export function adoptScenarioFromAddress(): void {
  const params: URLSearchParams = new URLSearchParams(window.location.search)
  const id: string | null = params.get('demo')
  if (!id) {
    return
  }
  const scenario: DemoScenario | undefined = DEMO_SCENARIOS.find(
    (item: DemoScenario): boolean => item.id === id,
  )
  current = { scenarioId: scenario ? id : null, session: scenario?.session ?? 'active' }
  write()

  // Every state starts with the menu open, unless the state itself folds it.
  const menu: Record<string, boolean> = {
    medask_doctors_sidebar_collapsed: scenario?.flags?.includes('menu-collapsed') ?? false,
    medask_doctors_menu_patients_collapsed: scenario?.flags?.includes('menu-sections-folded') ?? false,
    medask_doctors_menu_evidence_collapsed: scenario?.flags?.includes('menu-sections-folded') ?? false,
  }
  try {
    Object.entries(menu).forEach(([key, value]: [string, boolean]): void => localStorage.setItem(key, String(value)))
  } catch {
    // Storage blocked: the menu starts open anyway.
  }

  // A state can open as a doctor who has just finished setting up.
  try {
    if (scenario?.flags?.includes('first-time')) {
      sessionStorage.setItem('medask_doctors_newly_set_up', 'true')
    } else {
      sessionStorage.removeItem('medask_doctors_newly_set_up')
    }
  } catch {
    // Storage blocked: no first-time message.
  }

  const theme: string | null = params.get('theme')
  if (theme === 'dark' || theme === 'light') {
    document.documentElement.setAttribute('data-theme', theme)
  }
}

export function activeScenario(): DemoScenario | null {
  return DEMO_SCENARIOS.find((item: DemoScenario): boolean => item.id === current.scenarioId) ?? null
}

export function demoSession(): DemoSession {
  return current.session
}

export function setDemoSession(session: DemoSession): void {
  current = { ...current, session }
  write()
}
