// Plays a scenario's steps on the page: fills fields and presses buttons the
// way a person would, so the state appears through the screen's real logic.
import type { DemoStep } from '@/demo/demoTypes'

function pause(ms: number): Promise<void> {
  return new Promise((resolve: () => void): void => {
    window.setTimeout(resolve, ms)
  })
}

async function waitFor(selector: string): Promise<Element | null> {
  for (let attempt: number = 0; attempt < 60; attempt += 1) {
    const found: Element | null = document.querySelector(selector)
    if (found) {
      return found
    }
    await pause(50)
  }
  return null
}

function setValue(element: Element, value: string): void {
  const field = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

export async function runDemoSteps(steps: DemoStep[]): Promise<void> {
  for (const step of steps) {
    if ('wait' in step) {
      await pause(step.wait)
    } else if ('fill' in step) {
      const element: Element | null = await waitFor(step.fill)
      if (element) setValue(element, step.value)
    } else if ('click' in step) {
      const element: Element | null = await waitFor(step.click)
      if (element) (element as HTMLElement).click()
    } else {
      const element: Element | null = await waitFor(step.submit)
      if (element) (element as HTMLFormElement).requestSubmit()
    }
    await pause(30)
  }
}
