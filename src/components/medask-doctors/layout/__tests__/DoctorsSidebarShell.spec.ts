import { defineComponent, h } from 'vue'
import type { VNode } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Router } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import type { Pinia } from 'pinia'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'

import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'

/** Mirror production single-root attribute inheritance in isolated shell tests. */
const DoctorsSidebarStub = defineComponent({
  name: 'DoctorsSidebar',
  inheritAttrs: true,
  /**
   * Render a neutral root so only the real shell supplies the bounded class.
   * Called by Vue when the isolated shell mounts; no sidebar API work runs.
   * @returns A render function exposing the sidebar root for wiring assertions.
   */
  setup(): () => VNode {
    return (): VNode => h('aside', { 'data-testid': 'layout-sidebar' })
  },
})

/** Select the shell allocation observed by this test's real component mount. */
interface MountShellOptions {
  readonly viewportBounded?: boolean
}

const STORAGE_KEY: string = 'medask_doctors_sidebar_width'
let pinia: Pinia
let router: Router
let mountedWrappers: VueWrapper[] = []

/**
 * Mount the real shell with a neutral sidebar and synthetic slot content.
 * Called after each test creates its own Pinia and memory router; teardown
 * unmounts every tracked wrapper even when an assertion fails.
 * @param options - Omit the prop to observe its natural-height default.
 * @returns A wrapper exposing the shell's classes, track and preserved slot.
 */
function mountShell(options: MountShellOptions = {}): VueWrapper {
  const wrapper: VueWrapper = mount(DoctorsSidebarShell, {
    props: options,
    slots: {
      default:
        '<section data-testid="layout-slot">Layout-only workspace</section>',
    },
    global: {
      plugins: [pinia, router],
      stubs: { DoctorsSidebar: DoctorsSidebarStub },
    },
  })
  mountedWrappers.push(wrapper)
  return wrapper
}

describe('DoctorsSidebarShell', (): void => {
  beforeEach(async (): Promise<void> => {
    localStorage.clear()
    document.body.style.overflow = ''
    pinia = createPinia()
    setActivePinia(pinia)
    router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { template: '<div />' } }],
    })
    await router.push('/')
    await router.isReady()
  })

  afterEach((): void => {
    mountedWrappers.forEach((wrapper: VueWrapper): void => wrapper.unmount())
    mountedWrappers = []
    vi.restoreAllMocks()
    vi.clearAllMocks()
    localStorage.clear()
    document.body.style.overflow = ''
  })

  it('keeps natural-height allocation when viewportBounded is omitted', (): void => {
    const wrapper: VueWrapper = mountShell()

    expect(wrapper.classes()).not.toContain(
      'doctors-sidebar-shell--viewport-bounded',
    )
    expect(
      wrapper.get('[data-testid="layout-sidebar"]').classes(),
    ).not.toContain('doctors-sidebar--viewport-bounded')
    expect(wrapper.element.style.gridTemplateColumns).toBe('280px 1fr')
    expect(
      wrapper
        .get('.doctors-sidebar-shell-main [data-testid="layout-slot"]')
        .text(),
    ).toBe('Layout-only workspace')
  })

  it('keeps natural-height allocation when viewportBounded is false', (): void => {
    const wrapper: VueWrapper = mountShell({ viewportBounded: false })

    expect(wrapper.classes()).not.toContain(
      'doctors-sidebar-shell--viewport-bounded',
    )
    expect(
      wrapper.get('[data-testid="layout-sidebar"]').classes(),
    ).not.toContain('doctors-sidebar--viewport-bounded')
    expect(wrapper.element.style.gridTemplateColumns).toBe('280px 1fr')
    expect(
      wrapper
        .get('.doctors-sidebar-shell-main [data-testid="layout-slot"]')
        .text(),
    ).toBe('Layout-only workspace')
  })

  it('allocates bounded chat when viewportBounded is true', (): void => {
    const wrapper: VueWrapper = mountShell({ viewportBounded: true })

    expect(wrapper.classes()).toContain(
      'doctors-sidebar-shell--viewport-bounded',
    )
    expect(wrapper.get('[data-testid="layout-sidebar"]').classes()).toContain(
      'doctors-sidebar--viewport-bounded',
    )
    expect(wrapper.element.style.gridTemplateColumns).toBe(
      '280px minmax(0, 1fr)',
    )
    expect(
      wrapper
        .get('.doctors-sidebar-shell-main [data-testid="layout-slot"]')
        .text(),
    ).toBe('Layout-only workspace')
  })

  it('updates allocation without rewriting sidebar persistence when the prop changes', async (): Promise<void> => {
    localStorage.setItem(STORAGE_KEY, '480')
    const wrapper: VueWrapper = mountShell({ viewportBounded: false })

    expect(wrapper.element.style.gridTemplateColumns).toBe('480px 1fr')
    expect(wrapper.classes()).not.toContain(
      'doctors-sidebar-shell--viewport-bounded',
    )
    expect(
      wrapper.get('[data-testid="layout-sidebar"]').classes(),
    ).not.toContain('doctors-sidebar--viewport-bounded')
    expect(wrapper.get('[role="separator"]').attributes('style')).toContain(
      'left: 480px',
    )
    expect(localStorage.getItem(STORAGE_KEY)).toBe('480')

    await wrapper.setProps({ viewportBounded: true })

    expect(wrapper.element.style.gridTemplateColumns).toBe(
      '480px minmax(0, 1fr)',
    )
    expect(wrapper.classes()).toContain(
      'doctors-sidebar-shell--viewport-bounded',
    )
    expect(wrapper.get('[data-testid="layout-sidebar"]').classes()).toContain(
      'doctors-sidebar--viewport-bounded',
    )
    expect(wrapper.get('[role="separator"]').attributes('style')).toContain(
      'left: 480px',
    )
    expect(localStorage.getItem(STORAGE_KEY)).toBe('480')

    await wrapper.setProps({ viewportBounded: false })

    expect(wrapper.element.style.gridTemplateColumns).toBe('480px 1fr')
    expect(wrapper.classes()).not.toContain(
      'doctors-sidebar-shell--viewport-bounded',
    )
    expect(
      wrapper.get('[data-testid="layout-sidebar"]').classes(),
    ).not.toContain('doctors-sidebar--viewport-bounded')
    expect(wrapper.get('[role="separator"]').attributes('style')).toContain(
      'left: 480px',
    )
    expect(localStorage.getItem(STORAGE_KEY)).toBe('480')
    expect(
      wrapper
        .get('.doctors-sidebar-shell-main [data-testid="layout-slot"]')
        .text(),
    ).toBe('Layout-only workspace')
  })
})
