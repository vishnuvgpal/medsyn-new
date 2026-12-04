<script setup lang="ts">
import type { LegalDocument, LegalSection } from '@/types/legal'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'

const props = defineProps<{
  document: LegalDocument
}>()

function sectionId(section: LegalSection, index: number): string {
  const slug: string = section.heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
  return `section-${index + 1}-${slug}`
}
</script>

<template>
  <DoctorsCenteredFlowLayout>
    <template #header-action>
      <RouterLink class="doctors-legal-back" to="/">Back to MedSyn</RouterLink>
    </template>

    <article class="doctors-legal" data-testid="legal-document">
      <h1 class="doctors-legal-title">{{ props.document.title }}</h1>
      <p class="doctors-legal-meta">{{ props.document.meta }}</p>
      <p v-for="paragraph in props.document.intro ?? []" :key="paragraph" class="doctors-legal-paragraph">{{ paragraph }}</p>

      <section
        v-for="(section, sectionIndex) in props.document.sections"
        :id="sectionId(section, sectionIndex)"
        :key="section.heading"
        class="doctors-legal-section"
      >
        <h2 class="doctors-legal-heading">{{ sectionIndex + 1 }}. {{ section.heading }}</h2>

        <template v-for="(block, blockIndex) in section.blocks" :key="blockIndex">
          <p v-if="block.type === 'paragraph'" class="doctors-legal-paragraph">{{ block.text }}</p>

          <h3 v-else-if="block.type === 'subheading'" class="doctors-legal-subheading">{{ block.text }}</h3>

          <div v-else-if="block.type === 'note'" class="doctors-legal-note">
            <p v-for="paragraph in block.paragraphs" :key="paragraph" class="doctors-legal-paragraph">{{ paragraph }}</p>
          </div>

          <ul v-else-if="block.type === 'list'" class="doctors-legal-list">
            <li v-for="item in block.items" :key="item.text">
              <strong v-if="item.lead">{{ item.lead }}</strong>{{ item.lead ? ' ' : '' }}{{ item.text }}
            </li>
          </ul>

          <div v-else-if="block.type === 'table'" class="doctors-legal-table-wrap">
            <table class="doctors-legal-table">
              <thead>
                <tr>
                  <th v-for="header in block.headers" :key="header" scope="col">{{ header }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in block.rows" :key="row[0]">
                  <td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </article>
  </DoctorsCenteredFlowLayout>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-legal {
  width: 100%;
  max-width: 48rem;
  padding: 2.5rem 3rem;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xs);
}

.doctors-legal-back {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--medask-blue-action);
  text-decoration: none;
}

.doctors-legal-title {
  margin: 0 0 0.375rem;
  font-size: var(--display-sm-size);
  line-height: var(--display-sm-line);
  letter-spacing: -0.025em;
  font-weight: 600;
  color: var(--medask-ink-900);
}

.doctors-legal-meta {
  margin: 0 0 1.5rem;
  font-size: 0.8125rem;
  color: var(--medask-ink-400);
}

.doctors-legal-paragraph {
  margin: 0 0 0.875rem;
  font-size: 0.9375rem;
  line-height: 1.65;
  color: var(--medask-ink-700);
}

.doctors-legal-section {
  margin-top: 2rem;
}

.doctors-legal-heading {
  margin: 0 0 0.75rem;
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--medask-ink-900);
}

.doctors-legal-subheading {
  margin: 1.25rem 0 0.5rem;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--medask-ink-900);
}

.doctors-legal-note {
  margin: 0 0 0.875rem;
  padding: 12px 16px;
  border-radius: var(--radius-xl);
  background-color: var(--bg-secondary);
  @include m.on-grey-surface;

  .doctors-legal-paragraph:last-child {
    margin-bottom: 0;
  }
}

.doctors-legal-list {
  margin: 0 0 0.875rem;
  padding-left: 1.25rem;
  font-size: 0.9375rem;
  line-height: 1.65;
  color: var(--medask-ink-700);

  li + li {
    margin-top: 0.25rem;
  }

  strong {
    color: var(--medask-ink-900);
  }
}

.doctors-legal-table-wrap {
  margin: 0.5rem 0 1rem;
  overflow-x: auto;
}

.doctors-legal-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--medask-ink-700);

  th,
  td {
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--medask-ink-200);
    text-align: left;
    vertical-align: top;
  }

  th {
    background-color: var(--medask-ink-50);
    font-weight: 600;
    color: var(--medask-ink-900);
  }
}

@media (max-width: 767px) {
  .doctors-legal {
    padding: 1.5rem 1.25rem;
  }

  .doctors-legal-title {
    font-size: 1.5rem;
  }
}
</style>
