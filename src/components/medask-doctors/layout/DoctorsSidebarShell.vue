<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'

import DoctorsSidebar from '@/components/medask-doctors/chat/DoctorsSidebar.vue'
import { useResizableSidebar } from '@/composables/useResizableSidebar'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

/** Select viewport allocation without changing natural-height shell callers. */
interface Props {
  readonly viewportBounded?: boolean
}

const props = withDefaults(defineProps<Props>(), { viewportBounded: false })

const route = useRoute()
const uiStore = useMedaskDoctorsUiStore()
const { isMobileSidebarOpen, isSidebarCollapsed } = storeToRefs(uiStore)

/** Width of the folded menu: a strip of icons. Phones never fold it; they open it over the page. */
const COLLAPSED_SIDEBAR_WIDTH: number = 60
const { sidebarWidth, isResizing, startResize } = useResizableSidebar()

const activeConversationId = computed<string | undefined>(() => {
  return route.params.conversation_id as string | undefined
})

const shellStyle = computed<Record<string, string>>(
  (): Record<string, string> => {
    const mainTrack: string = props.viewportBounded ? 'minmax(0, 1fr)' : '1fr'
    const width: number = isSidebarCollapsed.value ? COLLAPSED_SIDEBAR_WIDTH : sidebarWidth.value
    return { gridTemplateColumns: `${width}px ${mainTrack}` }
  },
)
</script>

<template>
  <div
    class="doctors-sidebar-shell"
    :class="{
      'is-resizing': isResizing,
      'doctors-sidebar-shell--viewport-bounded': props.viewportBounded,
      'is-sidebar-collapsed': isSidebarCollapsed,
    }"
    :style="shellStyle"
  >
    <div
      class="doctors-sidebar-shell-backdrop"
      :class="{ 'is-visible': isMobileSidebarOpen }"
      @click="uiStore.closeMobileSidebar()"
    />
    <DoctorsSidebar
      :active-conversation-id="activeConversationId"
      :class="{ 'doctors-sidebar--viewport-bounded': props.viewportBounded }"
    />
    <div
      v-if="!isSidebarCollapsed"
      class="doctors-sidebar-shell-resizer"
      :style="{ left: `${sidebarWidth}px` }"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      @pointerdown="startResize"
    />
    <main class="doctors-sidebar-shell-main">
      <slot />
    </main>
  </div>
</template>

<style scoped lang="scss">
.doctors-sidebar-shell {
  position: relative;
  display: grid;
  min-height: 100vh;
  grid-template-columns: var(--doctors-sidebar-width) 1fr;
  background-color: var(--bg-primary);

  &.is-resizing {
    cursor: col-resize;
    user-select: none;
  }
}

.doctors-sidebar-shell-main {
  min-width: 0;
  background-color: var(--bg-primary);
}

.doctors-sidebar-shell--viewport-bounded {
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  grid-template-rows: minmax(0, 1fr);
  overflow: hidden;
}

.doctors-sidebar-shell--viewport-bounded .doctors-sidebar-shell-main {
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}

.doctors-sidebar-shell-resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1040;
  width: 0.625rem;
  margin-left: -0.3125rem;
  cursor: col-resize;
  touch-action: none;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    background-color: var(--border-secondary);
    transform: translateX(-50%);
    transition:
      background-color 0.15s ease,
      width 0.15s ease;
  }

  &:hover::after,
  .is-resizing &::after {
    width: 3px;
    background-color: var(--bg-accent);
  }
}

.doctors-sidebar-shell-backdrop {
  display: none;
}

@media (max-width: 767px) {
  .doctors-sidebar-shell {
    display: block;
  }

  .doctors-sidebar-shell-resizer {
    display: none;
  }

  .doctors-sidebar-shell-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 1050;
    background-color: var(--bg-overlay);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s ease;

    &.is-visible {
      opacity: 1;
      pointer-events: auto;
    }
  }
}
</style>
