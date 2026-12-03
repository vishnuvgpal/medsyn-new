import type { Router } from 'vue-router'

import { runDemoSteps } from '@/demo/demoAutopilot'
import { installDemoBackend } from '@/demo/demoBackend'
import { installDemoGoogle } from '@/demo/demoGoogle'
import { activeScenario, adoptScenarioFromAddress } from '@/demo/demoState'
import type { DemoScenario } from '@/demo/demoTypes'

/** Switch on sample-data mode: sample server, the /states page and the autopilot. */
export function installDemo(router: Router): void {
  adoptScenarioFromAddress()
  installDemoBackend()
  installDemoGoogle()

  router.addRoute({
    path: '/states',
    name: 'demo-states',
    component: () => import('@/demo/DemoStatesView.vue'),
  })

  const scenario: DemoScenario | null = activeScenario()
  const hasDemoParam: boolean = new URLSearchParams(window.location.search).has('demo')
  if (scenario?.steps && hasDemoParam) {
    void router.isReady().then((): void => {
      // Give the route gate time to restore the session and settle on the page.
      window.setTimeout((): void => void runDemoSteps(scenario.steps ?? []), 900)
    })
  }
}
