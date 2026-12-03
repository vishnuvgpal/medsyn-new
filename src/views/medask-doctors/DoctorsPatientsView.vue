<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'

import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import { DOCTORS_PATIENT_SEX_LABELS } from '@/types/medaskDoctorsPatients'

const SKELETON_CARD_COUNT: number = 6

const patientsStore = useMedaskDoctorsPatientsStore()
const uiStore = useMedaskDoctorsUiStore()
const router = useRouter()
const { patients, listState } = storeToRefs(patientsStore)

onMounted(async (): Promise<void> => {
  await patientsStore.loadPatients()
})

async function openNewPatient(): Promise<void> {
  await router.push('/patients/new')
}

/** The search box on this page opens the one search the app has, over chats and patients. */
function openSearch(): void {
  uiStore.openSearch({ mode: 'patients' })
}
</script>

<template>
  <DoctorsSidebarShell>
    <DoctorsMobileTopBar title="Patients">
      <button type="button" class="doctors-patients-mobile-new" aria-label="New patient" @click="openNewPatient">
        <DoctorsIcon name="plus" :size="14" />
        Patient
      </button>
    </DoctorsMobileTopBar>
    <div class="doctors-page">
      <header class="doctors-page-header">
        <div class="doctors-page-header-copy">
          <h1 class="doctors-page-title">Patients</h1>
          <p class="doctors-page-subtitle">Organise conversations, reports and visit notes around the people you treat.</p>
        </div>
        <button type="button" class="doctors-page-primary" @click="openNewPatient">
          <DoctorsIcon name="plus" :size="14" />
          New patient
        </button>
      </header>

      <div class="doctors-page-body">
        <div class="doctors-patients-wrap">
          <div class="doctors-patients-toolbar">
            <button type="button" class="doctors-patients-search" @click="openSearch">
              <DoctorsIcon name="search" :size="20" />
              <span>Search patients…</span>
            </button>
            <div class="doctors-patients-count">
              <template v-if="listState === 'loading' || listState === 'idle'">Loading…</template>
              <template v-else>{{ patients.length }} {{ patients.length === 1 ? 'patient' : 'patients' }}</template>
            </div>
          </div>

          <div
            v-if="listState === 'loading' || listState === 'idle'"
            class="doctors-patients-grid"
            role="status"
            aria-label="Loading patients"
          >
            <div v-for="index in SKELETON_CARD_COUNT" :key="index" class="doctors-patient-card is-loading">
              <div class="doctors-patient-card-head">
                <span class="doctors-page-skeleton is-avatar" />
                <div class="doctors-patient-card-skeleton-lines">
                  <span class="doctors-page-skeleton is-title" />
                  <span class="doctors-page-skeleton is-meta" />
                </div>
              </div>
              <span class="doctors-page-skeleton is-chip" />
              <span class="doctors-page-skeleton is-foot" />
            </div>
          </div>

          <DoctorsAlert
            v-else-if="listState === 'failed'"
            tone="error"
            title="Your patients could not be loaded"
          >
            Check your connection and try again.
            <template #action>
              <button type="button" @click="patientsStore.loadPatients()">Retry</button>
            </template>
          </DoctorsAlert>

          <div v-else-if="patients.length === 0" class="doctors-page-empty">
            <div class="doctors-page-empty-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="9" cy="8" r="4" />
                <path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
              </svg>
            </div>
            <p class="doctors-page-empty-title">No patients yet</p>
            <p class="doctors-page-empty-copy">
              Add a patient to keep their reports, visit notes and chats in one place. Answers about them then take their history into account.
            </p>
            <button type="button" class="doctors-page-empty-action" @click="openNewPatient">
              <DoctorsIcon name="plus" :size="14" />
              Add your first patient
            </button>
          </div>

          <div v-else class="doctors-patients-grid">
            <RouterLink
              v-for="patient in patients"
              :key="patient.id"
              class="doctors-patient-card"
              :to="`/patients/${patient.id}`"
            >
              <div class="doctors-patient-card-head">
                <div class="doctors-patient-avatar" :class="`is-${patient.avatarTone}`">{{ patient.initials }}</div>
                <div class="doctors-patient-card-copy">
                  <div class="doctors-patient-card-name">{{ patient.name }}</div>
                  <div class="doctors-patient-card-meta">
                    {{ patient.age }} · {{ DOCTORS_PATIENT_SEX_LABELS[patient.sex] }}<template v-if="patient.mrn"> · MRN {{ patient.mrn }}</template>
                  </div>
                </div>
              </div>
              <div class="doctors-patient-card-chips">
                <span
                  v-for="(condition, index) in patient.primaryConditions.slice(0, 3)"
                  :key="condition"
                  class="doctors-patient-chip"
                  :class="{ 'is-primary': index === 0 }"
                >
                  {{ condition }}
                </span>
              </div>
              <div class="doctors-patient-card-foot">
                <span>
                  <DoctorsIcon name="document" :size="12" />
                  {{ patient.reports.length }} reports
                </span>
                <span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  {{ patient.chats.length }} chats
                </span>
                <span class="doctors-patient-card-seen">{{ patient.lastSeenLabel }}</span>
              </div>
            </RouterLink>

            <RouterLink class="doctors-patient-card is-add" to="/patients/new">
              <div class="doctors-patient-card-add-icon"><DoctorsIcon name="plus" :size="22" /></div>
              <div class="doctors-patient-card-add-title">Add a new patient</div>
              <div class="doctors-patient-card-add-copy">
                Create a record to organise their reports, visits and conversations
              </div>
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </DoctorsSidebarShell>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;
@use '@/assets/css/doctors-page' as page;

@include page.styles;

.doctors-patients-mobile-new {
  @include m.button-primary;
  height: 36px;
  padding: 0 12px;
  gap: 6px;
  white-space: nowrap;
}

// This header carries a second line, so it gets a little more room.
.doctors-page-header {
  padding-block: 16px;
}

.doctors-patients-wrap {
  max-width: 1120px;
  margin: 0 auto;
}

.doctors-patients-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}

.doctors-patients-search {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 180px;
  max-width: 480px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  background-color: var(--bg-primary);
  color: var(--text-quaternary);
  box-shadow: var(--shadow-xs);
  text-align: left;
  @include m.text-md;
  @include m.focus-visible-ring;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.doctors-patients-count {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--text-tertiary);
  font-weight: 500;
  @include m.text-sm;
}

.doctors-patients-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.doctors-patient-card {
  display: flex;
  flex-direction: column;
  min-height: 160px;
  padding: 20px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;

  &:hover:not(.is-loading) {
    border-color: var(--border-primary);
    box-shadow: var(--shadow-md);
    transform: translateY(-1px);
  }
}

.doctors-patient-card-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}

.doctors-patient-card-copy {
  min-width: 0;
}

.doctors-patient-card-name {
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.01em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-md;
}

.doctors-patient-card-meta {
  margin-top: 2px;
  color: var(--text-tertiary);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.text-xs;
}

.doctors-patient-card-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 24px;
  margin-bottom: 14px;
}

.doctors-patient-card-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid var(--border-secondary);
  color: var(--text-tertiary);
  font-weight: 500;
  @include m.text-xs;

  span {
    display: flex;
    align-items: center;
    gap: 6px;
  }
}

.doctors-patient-card-seen {
  margin-left: auto;
}

.doctors-patient-card.is-add {
  align-items: center;
  justify-content: center;
  border: 1.5px dashed var(--border-primary);
  background-color: transparent;
  color: var(--text-tertiary);
  text-align: center;

  &:hover {
    border-color: var(--button-primary-bg);
    background-color: var(--bg-primary);
    box-shadow: none;
    transform: none;

    .doctors-patient-card-add-icon {
      background-color: var(--button-primary-bg);
      color: var(--button-primary-fg);
    }

    .doctors-patient-card-add-title {
      color: var(--text-primary);
    }
  }
}

.doctors-patient-card-add-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-bottom: 12px;
  border-radius: var(--radius-md);
  background-color: var(--bg-tertiary);
  color: var(--text-tertiary);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.doctors-patient-card-add-title {
  color: var(--text-secondary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-patient-card-add-copy {
  margin-top: 4px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-patient-card-skeleton-lines {
  flex: 1;
}

.doctors-page-skeleton {
  &.is-avatar { width: 44px; height: 44px; }
  &.is-title { width: 66%; height: 16px; margin-bottom: 8px; }
  &.is-meta { width: 50%; height: 12px; }
  &.is-chip { width: 50%; height: 20px; margin-bottom: 20px; border-radius: var(--radius-full); }
  &.is-foot { width: 75%; height: 12px; }
}

@media (max-width: 1100px) {
  .doctors-patients-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .doctors-patients-grid {
    grid-template-columns: 1fr;
  }
}
</style>
