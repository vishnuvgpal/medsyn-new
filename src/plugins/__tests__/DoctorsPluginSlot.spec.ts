import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

// vi.mock is hoisted above everything, so the probe component is built in vi.hoisted.
const { ProbeAction } = vi.hoisted(() => ({
  ProbeAction: {
    name: 'ProbeAction',
    props: { conversationId: { type: String, required: true } },
    template: '<button class="probe-action">probe {{ conversationId }}</button>',
  },
}))

vi.mock('@/plugins/registry', () => ({
  PLUGIN_SLOT_REGISTRY: {
    'conversation-actions': [{ pluginName: 'probe', component: ProbeAction }],
    'conversation-panel': [],
  },
}))

import DoctorsPluginSlot from '@/plugins/DoctorsPluginSlot.vue'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

function enable(plugins: Record<string, boolean>): void {
  const auth = useMedaskDoctorsAuthStore()
  auth.plugins = Object.fromEntries(
    Object.entries(plugins).map(([name, enabled]) => [name, { enabled }]),
  )
}

describe('DoctorsPluginSlot', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  it('renders a registered plugin component when that plugin is enabled', (): void => {
    enable({ probe: true })

    const wrapper = mount(DoctorsPluginSlot, {
      props: { name: 'conversation-actions', conversationId: 'conv-1' },
    })

    expect(wrapper.find('.probe-action').text()).toBe('probe conv-1')
  })

  it('renders nothing when the plugin is switched off', (): void => {
    enable({ probe: false })

    const wrapper = mount(DoctorsPluginSlot, {
      props: { name: 'conversation-actions', conversationId: 'conv-1' },
    })

    expect(wrapper.find('.probe-action').exists()).toBe(false)
  })

  it('renders nothing when the bootstrap does not mention the plugin', (): void => {
    enable({})

    const wrapper = mount(DoctorsPluginSlot, {
      props: { name: 'conversation-actions', conversationId: 'conv-1' },
    })

    expect(wrapper.find('.probe-action').exists()).toBe(false)
  })

  it('renders nothing for a slot no plugin registered into', (): void => {
    enable({ probe: true })

    const wrapper = mount(DoctorsPluginSlot, {
      props: { name: 'conversation-panel', conversationId: 'conv-1' },
    })

    expect(wrapper.find('.probe-action').exists()).toBe(false)
  })
})
