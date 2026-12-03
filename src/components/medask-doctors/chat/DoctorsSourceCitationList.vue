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
@use '@/assets/css/doctors-mixins' as m;

.doctors-drawer-group {
  margin-bottom: 20px;

  &:last-child {
    margin-bottom: 0;
  }
}

.doctors-drawer-group-label {
  margin-bottom: 8px;
  color: var(--text-tertiary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-drawer-card {
  margin-bottom: 8px;
  padding: 12px 14px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-primary);

  &:last-child {
    margin-bottom: 0;
  }
}

.doctors-drawer-card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}

.doctors-drawer-badge {
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  background-color: var(--bg-badge-guideline);
  color: var(--text-badge-guideline);
  font-size: 11px;
  line-height: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.doctors-drawer-year {
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  background-color: var(--bg-tertiary);
  color: var(--text-secondary);
  font-size: 11px;
  line-height: 16px;
  font-weight: 600;
}

.doctors-drawer-card-title {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-drawer-card-meta {
  margin-top: 2px;
  color: var(--text-secondary);
  @include m.text-xs;
}
</style>
