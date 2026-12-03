<script setup lang="ts">
import { computed } from 'vue'

import type { ReadonlyDoctorsCitation } from '@/types/medaskDoctors'

const props = defineProps<{
  citations: readonly ReadonlyDoctorsCitation[]
}>()

const groupedCitations = computed<Record<string, ReadonlyDoctorsCitation[]>>(
  () => {
    return props.citations.reduce(
      (
        groups: Record<string, ReadonlyDoctorsCitation[]>,
        citation: ReadonlyDoctorsCitation,
      ): Record<string, ReadonlyDoctorsCitation[]> => {
        const key: string = `tier-${citation.tier}`
        const nextGroup: ReadonlyDoctorsCitation[] = groups[key] ?? []
        return {
          ...groups,
          [key]: [...nextGroup, citation],
        }
      },
      {},
    )
  },
)

function tierLabel(key: string): string {
  if (key === 'tier-1') {
    return 'Tier 1 · Clinical Guidelines'
  }

  if (key === 'tier-2') {
    return 'Tier 2 · Journals & Textbooks'
  }

  return 'Tier 3 · PubMed Abstracts'
}
</script>

<template>
  <section
    v-for="(items, key) in groupedCitations"
    :key="key"
    class="doctors-drawer-group"
  >
    <div class="doctors-drawer-group-label">{{ tierLabel(key) }}</div>
    <article
      v-for="citation in items"
      :key="`${key}-${citation.title}`"
      class="doctors-drawer-card"
    >
      <div class="doctors-drawer-card-head">
        <span class="doctors-drawer-badge">{{ citation.badge }}</span>
        <span class="doctors-drawer-year">{{ citation.year }}</span>
      </div>
      <div class="doctors-drawer-card-title">{{ citation.title }}</div>
      <div class="doctors-drawer-card-meta">{{ citation.meta }}</div>
    </article>
  </section>
</template>

<style scoped lang="scss">
.doctors-drawer-group + .doctors-drawer-group {
  margin-top: 1.5rem;
}

.doctors-drawer-group-label {
  margin-bottom: 0.75rem;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--medask-teal-600);
}

.doctors-drawer-card {
  padding: 0.875rem 0.9375rem;
  border: 1px solid var(--medask-ink-200);
  border-left: 3px solid var(--medask-teal-500);
  border-radius: 0.75rem;
  background-color: #fff;
}

.doctors-drawer-card + .doctors-drawer-card {
  margin-top: 0.625rem;
}

.doctors-drawer-card-head {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.doctors-drawer-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.45rem;
  border-radius: 0.35rem;
  background-color: var(--medask-teal-50);
  color: var(--medask-teal-600);
  font-size: 0.625rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.doctors-drawer-year,
.doctors-drawer-card-meta {
  font-size: 0.71875rem;
  color: var(--medask-ink-500);
}

.doctors-drawer-card-title {
  margin-bottom: 0.25rem;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--medask-ink-900);
  line-height: 1.4;
}
</style>
