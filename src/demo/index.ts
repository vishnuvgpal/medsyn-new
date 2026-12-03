import type { Router } from 'vue-router'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { runDemoSteps } from '@/demo/demoAutopilot'
import { installDemoBackend } from '@/demo/demoBackend'
import { installDemoGoogle } from '@/demo/demoGoogle'
import { installDemoMicrophone } from '@/demo/demoMicrophone'
import { installDemoUploads } from '@/demo/demoUpload'
import { activeScenario, adoptScenarioFromAddress } from '@/demo/demoState'
import type { DemoScenario } from '@/demo/demoTypes'

/** Switch on sample-data mode: sample server, the /states page and the autopilot. */
export function installDemo(router: Router): void {
  adoptScenarioFromAddress()
  installDemoBackend()
  installDemoGoogle()
  installDemoUploads()
  installDemoMicrophone()

  router.addRoute({
    path: '/states',
    name: 'demo-states',
    component: () => import('@/demo/DemoStatesView.vue'),
  })

  const scenario: DemoScenario | null = activeScenario()
  if (scenario?.flags?.includes('offline')) {
    // Tell the app the browser is offline, the way the browser itself would.
    let online: boolean = false
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: (): boolean => online })
    if (scenario.flags.includes('back-online')) {
      window.setTimeout((): void => {
        online = true
        window.dispatchEvent(new Event('online'))
      }, 2600)
    }
  }
  if (scenario?.flags?.includes('session-expires')) {
    // The next thing the app asks the server for is refused, as it would be after a long idle spell.
    window.setTimeout((): void => {
      void medaskDoctorsApiClient.doctorsMe.usage().catch((): void => undefined)
    }, 3200)
  }
  const hasDemoParam: boolean = new URLSearchParams(window.location.search).has('demo')
  if (scenario?.steps && hasDemoParam) {
    void router.isReady().then((): void => {
      // Give the route gate time to restore the session and settle on the page.
      window.setTimeout((): void => void runDemoSteps(scenario.steps ?? []), 1800)
    })
  }
}
