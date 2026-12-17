<script setup lang="ts">
const BASE: string = import.meta.env.BASE_URL
// Review page: every screen and state, each opening in its own tab.
import { computed } from 'vue'

import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'
import { DEMO_SCENARIO_GROUPS, DEMO_SCENARIOS, backingFor, noteFor } from '@/demo/demoScenarios'
import type { DemoBacking } from '@/demo/demoScenarios'
import type { DemoScenario, DemoScenarioGroup } from '@/demo/demoTypes'

interface ScreenEntry {
  screenId: string
  screen: string
  scenarios: DemoScenario[]
}

interface AreaEntry {
  area: string
  screens: ScreenEntry[]
}

const areas = computed<AreaEntry[]>((): AreaEntry[] =>
  DEMO_SCENARIO_GROUPS.map((group: DemoScenarioGroup): AreaEntry => {
    const screens: ScreenEntry[] = []
    group.scenarios.forEach((scenario: DemoScenario): void => {
      let entry: ScreenEntry | undefined = screens.find(
        (item: ScreenEntry): boolean => item.screenId === scenario.screenId,
      )
      if (!entry) {
        entry = { screenId: scenario.screenId, screen: scenario.screen, scenarios: [] }
        screens.push(entry)
      }
      entry.scenarios.push(scenario)
    })
    return { area: group.area, screens }
  }),
)

const screenCount = computed<number>((): number =>
  areas.value.reduce((total: number, area: AreaEntry): number => total + area.screens.length, 0),
)

function countOf(backing: DemoBacking): number {
  return DEMO_SCENARIOS.filter((scenario: DemoScenario): boolean => backingFor(scenario) === backing).length
}

function hrefFor(scenario: DemoScenario): string {
  const hashAt: number = scenario.path.indexOf('#')
  const path: string = hashAt === -1 ? scenario.path : scenario.path.slice(0, hashAt)
  const hash: string = hashAt === -1 ? '' : scenario.path.slice(hashAt + 1)
  const separator: string = path.includes('?') ? '&' : '?'
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}${path}${separator}demo=${scenario.id}${hash ? `#${hash}` : ''}`
}
</script>

<template>
  <div class="demo-states">
    <header class="demo-states-header">
      <DoctorsLogo :height="28" />
      <a class="demo-states-open" :href="`${BASE}login?demo=a1-default`">Open the app</a>
    </header>
    <main class="demo-states-main">
      <h1 class="demo-states-title">Screens and states</h1>
      <p class="demo-states-copy">
        {{ DEMO_SCENARIOS.length }} states across {{ screenCount }} screens. Each link opens that state in a new tab,
        reached the way a doctor would reach it. IDs match the state register. Add
        <code>&amp;theme=dark</code> to check dark mode.
      </p>
      <ul class="demo-states-legend">
        <li><span class="demo-states-dot is-api" /> <strong>{{ countOf('api') }}</strong> read an answer the server already gives today</li>
        <li><span class="demo-states-dot is-front" /> <strong>{{ countOf('front') }}</strong> need nothing from the server</li>
        <li><span class="demo-states-dot is-check" /> <strong>{{ countOf('check') }}</strong> depend on a server code or message: hover for what to confirm</li>
      </ul>

      <section v-for="area in areas" :key="area.area" class="demo-states-area">
        <h2 class="demo-states-area-title">{{ area.area }}</h2>
        <div class="demo-states-card">
          <div v-for="screen in area.screens" :key="screen.screenId" class="demo-states-row">
            <div>
              <span class="demo-states-id">{{ screen.screenId }}</span>
              <span class="demo-states-screen">{{ screen.screen }}</span>
            </div>
            <div class="demo-states-links">
              <a
                v-for="scenario in screen.scenarios"
                :key="scenario.id"
                class="demo-states-link"
                :class="`is-${backingFor(scenario)}`"
                :href="hrefFor(scenario)"
                :title="noteFor(scenario)"
                target="_blank"
                rel="noreferrer"
              >
                <span class="demo-states-dot" :class="`is-${backingFor(scenario)}`" />
                {{ scenario.label }}
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.demo-states {
  min-height: 100vh;
  background-color: var(--bg-secondary);
}

.demo-states-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 48px;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.demo-states-open {
  @include m.link;
  @include m.text-sm;
}

.demo-states-main {
  max-width: 1040px;
  margin: 0 auto;
  padding: 40px 20px;
}

.demo-states-title {
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.025em;
  @include m.display-sm;
}

.demo-states-copy {
  max-width: 640px;
  margin-top: 8px;
  color: var(--text-tertiary);
  @include m.text-md;

  code {
    padding: 0 4px;
    border-radius: var(--radius-sm);
    background-color: var(--bg-tertiary);
    @include m.text-sm;
  }
}

.demo-states-area {
  margin-top: 40px;
}

.demo-states-area-title {
  margin-bottom: 12px;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-lg;
}

.demo-states-card {
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  overflow: hidden;
}

.demo-states-row {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 8px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-tertiary);

  &:last-child {
    border-bottom: 0;
  }
}

.demo-states-id {
  margin-right: 8px;
  @include m.badge;
}

.demo-states-screen {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.demo-states-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.demo-states-link {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-full);
  background-color: var(--bg-primary);
  color: var(--text-secondary);
  font-weight: 500;
  text-decoration: none;
  @include m.text-xs;

  &:hover {
    border-color: var(--border-accent);
    background-color: var(--bg-accent-subtle);
    color: var(--text-accent);
  }

  &.is-check {
    border-style: dashed;
  }
}

.demo-states-legend {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 16px 0 0;
  padding: 0;
  color: var(--text-secondary);
  list-style: none;
  @include m.text-sm;
}

.demo-states-dot {
  display: inline-block;
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: var(--radius-full);

  &.is-api { background-color: var(--fg-success-primary, var(--teal-500)); }
  &.is-front { background-color: var(--n-400); }
  &.is-check { background-color: var(--fg-warning-primary); }
}

@include m.below-md {
  .demo-states-header {
    padding: 16px 20px;
  }

  .demo-states-row {
    grid-template-columns: 1fr;
  }
}
</style>
