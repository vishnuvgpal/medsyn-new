/**
 * Plugin slot registry (FR-27 27.b IP-5).
 *
 * The one place the doctors app names its plugins. Core views render a
 * `DoctorsPluginSlot` by slot name and never import a plugin directly; a slot
 * shows a plugin's component only while the bootstrap reports that plugin on.
 */
import type { Component } from 'vue'

import SummariseAction from '@/plugins/summary/components/SummariseAction.vue'
import SummaryConversationPanel from '@/plugins/summary/components/SummaryConversationPanel.vue'

/** Places in the core UI a plugin can render into. */
export type PluginSlotName = 'conversation-actions' | 'conversation-panel'

/** One plugin component registered into one slot. */
export interface PluginSlotEntry {
  /** The plugin's registered name; matches the backend's `MEDASK_PLUGINS`. */
  readonly pluginName: string
  /** Rendered with a `conversationId` prop. */
  readonly component: Component
}

export const PLUGIN_SLOT_REGISTRY: Readonly<Record<PluginSlotName, readonly PluginSlotEntry[]>> = {
  'conversation-actions': [{ pluginName: 'summary', component: SummariseAction }],
  'conversation-panel': [{ pluginName: 'summary', component: SummaryConversationPanel }],
}
