<script setup lang="ts">
import { computed } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import DoctorsSourceCitationList from '@/components/medask-doctors/chat/DoctorsSourceCitationList.vue'
import type { DoctorsCitation } from '@/types/medaskDoctors'

const props = withDefaults(
  defineProps<{
    open: boolean
    citations: DoctorsCitation[]
    takeaway?: string | null
    mode?: 'sources' | 'takeaway'
  }>(),
  {
    takeaway: null,
    mode: 'sources',
  },
)

const emit = defineEmits<{
  close: []
}>()

const citationTierCount = computed<number>(
  (): number =>
    new Set(
      props.citations.map((citation: DoctorsCitation): number => citation.tier),
    ).size,
)
</script>

<template>
  <div class="doctors-drawer-root" :class="{ 'is-open': props.open }">
    <div class="doctors-drawer-backdrop" @click="emit('close')" />
    <aside class="doctors-drawer-panel" :aria-hidden="!props.open">
      <header class="doctors-drawer-header">
        <div>
          <div class="doctors-drawer-title">
            {{ props.mode === 'takeaway' ? 'Takeaway' : 'Sources' }}
          </div>
          <div class="doctors-drawer-subtitle">
            {{
              props.mode === 'takeaway'
                ? 'Quick summary of the answer'
                : `${props.citations.length} citations across ${citationTierCount} tiers`
            }}
          </div>
        </div>
        <button
          type="button"
          class="doctors-drawer-close"
          aria-label="Close"
          @click="emit('close')"
        >
          <DoctorsIcon name="close" :size="16" />
        </button>
      </header>
      <div
        class="doctors-drawer-body"
        tabindex="0"
        role="region"
        aria-label="Answer sources and takeaway"
      >
        <div v-if="props.mode === 'takeaway'" class="doctors-drawer-takeaway">
          <div
            v-html="
              props.takeaway || '<p>No takeaway generated for this answer.</p>'
            "
          />
        </div>
        <DoctorsSourceCitationList v-else :citations="props.citations" />
      </div>
    </aside>
  </div>
</template>

<style scoped lang="scss">
.doctors-drawer-root {
  position: fixed;
  inset: 0;
  z-index: 1150;
  /* Contain the closed translation, not the panel's real content. */
  overflow: hidden;
  pointer-events: none;

  &.is-open {
    pointer-events: auto;
  }
}

.doctors-drawer-backdrop {
  position: absolute;
  inset: 0;
  background-color: rgba(13, 22, 38, 0.3);
  opacity: 0;
  transition: opacity 0.2s ease;

  .is-open & {
    opacity: 1;
  }
}

.doctors-drawer-panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(26.25rem, 90vw);
  min-width: 0;
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--medask-ink-200);
  background-color: var(--medask-ink-50);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
  transform: translateX(100%);
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);

  .is-open & {
    transform: translateX(0);
  }
}

.doctors-drawer-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  padding: 1.125rem 1.5rem;
  border-bottom: 1px solid var(--medask-ink-200);
  background-color: #fff;
}

.doctors-drawer-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-drawer-subtitle {
  margin-top: 0.25rem;
  font-size: 0.78125rem;
  color: var(--medask-ink-500);
}

.doctors-drawer-close {
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 0.625rem;
  background-color: transparent;
  color: var(--medask-ink-500);
}

.doctors-drawer-body {
  flex: 1 1 0;
  min-height: 4rem;
  min-width: 0;
  overflow-y: auto;
  overflow-x: auto;
  overflow-wrap: anywhere;
  padding: 1.25rem;
}

.doctors-drawer-body:focus-visible {
  outline: 2px solid var(--medask-blue-action);
  outline-offset: -2px;
}

.doctors-drawer-takeaway {
  padding: 1rem 1.25rem;
  border-left: 3px solid var(--medask-teal-500);
  border-radius: 0.75rem;
  background: linear-gradient(135deg, #eef8f7, #f0faf9);
  color: var(--medask-ink-900);
}
</style>
