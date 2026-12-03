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

function attachFiles(input: HTMLInputElement, files: Array<{ name: string; size: number }>): void {
  const transfer: DataTransfer = new DataTransfer()
  files.forEach((entry: { name: string; size: number }): void => {
    const file: File = new File([''], entry.name)
    // Report the sample size without building a file that large.
    Object.defineProperty(file, 'size', { value: entry.size })
    transfer.items.add(file)
  })
  input.files = transfer.files
  // DataTransfer copies the File, so set the size again on the copies.
  Array.from(input.files).forEach((file: File, index: number): void => {
    Object.defineProperty(file, 'size', { value: files[index]?.size ?? 0 })
  })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

export async function runDemoSteps(steps: DemoStep[]): Promise<void> {
  for (const step of steps) {
    if ('wait' in step) {
      await pause(step.wait)
    } else if ('fill' in step) {
      const element: Element | null = await waitFor(step.fill)
      if (element) setValue(element, step.value)
    } else if ('attach' in step) {
      const element: Element | null = await waitFor(step.attach)
      if (element) attachFiles(element as HTMLInputElement, step.files)
    } else if ('dragOver' in step) {
      const element: Element | null = await waitFor(step.dragOver)
      element?.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true }))
    } else if ('scrollTo' in step) {
      const element: Element | null = await waitFor(step.scrollTo)
      if (element) {
        element.scrollTop =
          step.fraction !== undefined
            ? (element.scrollHeight - element.clientHeight) * step.fraction
            : (step.top ?? 0)
      }
    } else if ('key' in step) {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: step.key, ctrlKey: step.ctrl === true, bubbles: true, cancelable: true }),
      )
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
