/*
 * Appearance: System follows the device, Light and Dark force a mode.
 * The choice sits on <html data-theme>, and every colour comes from tokens
 * that switch on that attribute, so no component needs its own dark styles.
 * index.html applies the saved choice before first paint to avoid a flash.
 */
export type DoctorsAppearance = 'system' | 'light' | 'dark'

export const DOCTORS_APPEARANCE_STORAGE_KEY: string = 'medask-appearance'

export function readDoctorsAppearance(): DoctorsAppearance {
  try {
    const stored: string | null = localStorage.getItem(DOCTORS_APPEARANCE_STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

export function applyDoctorsAppearance(appearance: DoctorsAppearance): void {
  const root: HTMLElement = document.documentElement
  if (appearance === 'system') {
    root.removeAttribute('data-theme')
  } else {
    root.setAttribute('data-theme', appearance)
  }

  try {
    if (appearance === 'system') {
      localStorage.removeItem(DOCTORS_APPEARANCE_STORAGE_KEY)
    } else {
      localStorage.setItem(DOCTORS_APPEARANCE_STORAGE_KEY, appearance)
    }
  } catch {
    // Storage unavailable: the choice lasts for this visit only.
  }
}
