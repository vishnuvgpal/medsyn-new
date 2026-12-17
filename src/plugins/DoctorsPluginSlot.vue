<script setup lang="ts">
import { computed } from 'vue'

import { PLUGIN_SLOT_REGISTRY } from '@/plugins/registry'
import type { PluginSlotEntry, PluginSlotName } from '@/plugins/registry'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'

const props = defineProps<{
  name: PluginSlotName
  conversationId: string
}>()

const authStore = useMedaskDoctorsAuthStore()

/** Components registered into this slot whose plugin the bootstrap switched on. */
const enabledEntries = computed<readonly PluginSlotEntry[]>(() =>
  (PLUGIN_SLOT_REGISTRY[props.name] ?? []).filter((entry: PluginSlotEntry): boolean =>
    authStore.isPluginEnabled(entry.pluginName),
  ),
)
</script>

<template>
  <component
    :is="entry.component"
    v-for="entry in enabledEntries"
    :key="entry.pluginName"
    :conversation-id="props.conversationId"
  />
</template>
