<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'

import DoctorsMobileTopBar from '@/components/medask-doctors/chat/DoctorsMobileTopBar.vue'
import DoctorsSidebarShell from '@/components/medask-doctors/layout/DoctorsSidebarShell.vue'
import DoctorsPatientEditDialog from '@/components/medask-doctors/patients/DoctorsPatientEditDialog.vue'
import DoctorsPatientReportRow from '@/components/medask-doctors/patients/DoctorsPatientReportRow.vue'
import DoctorsPatientReportViewer from '@/components/medask-doctors/patients/DoctorsPatientReportViewer.vue'
import DoctorsPatientVisitDialog from '@/components/medask-doctors/patients/DoctorsPatientVisitDialog.vue'
import DoctorsTranscribeButton from '@/components/medask-doctors/patients/DoctorsTranscribeButton.vue'
import DoctorsAlert from '@/components/medask-doctors/shared/DoctorsAlert.vue'
import DoctorsFullPageMessage from '@/components/medask-doctors/shared/DoctorsFullPageMessage.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import {
  DOCTORS_PATIENT_REPORT_EXTENSIONS,
  DOCTORS_PATIENT_REPORT_MAX_SIZE_MB,
  DOCTORS_PATIENT_SEX_LABELS,
} from '@/types/medaskDoctorsPatients'
import type {
  DoctorsPatientChat,
  DoctorsPatientForm,
  DoctorsPatientReport,
  DoctorsPatientVisit,
  DoctorsPatientVisitForm,
} from '@/types/medaskDoctorsPatients'

type PatientTab = 'reports' | 'visits' | 'chats'

const TABS: readonly { id: PatientTab; label: string }[] = [
  { id: 'reports', label: 'Reports' },
  { id: 'visits', label: 'Visit notes' },
  { id: 'chats', label: 'Chats' },
]
const REPORT_ACCEPT: string = DOCTORS_PATIENT_REPORT_EXTENSIONS.map((extension: string): string => `.${extension}`).join(',')

const props = defineProps<{
  patient_id: string
}>()

const patientsStore = useMedaskDoctorsPatientsStore()
const uiStore = useMedaskDoctorsUiStore()
const route = useRoute()
const router = useRouter()
const { activePatient: patient, activePatientState, isSaving } = storeToRefs(patientsStore)

const tab = ref<PatientTab>('chats')
const isEditOpen = ref<boolean>(false)
const isAddVisitOpen = ref<boolean>(false)
const editingVisit = ref<DoctorsPatientVisit | null>(null)
const viewingReport = ref<DoctorsPatientReport | null>(null)
/** Name of the last file that was not accepted (wrong type or too large). */
const refusedFileName = ref<string>('')
const reportInput = ref<HTMLInputElement | null>(null)
const isStartingChat = ref<boolean>(false)
/** Why the open form's last save did not go through. Cleared when a form opens or saves. */
const saveError = ref<string>('')
watch([isEditOpen, isAddVisitOpen, editingVisit], (): void => {
  saveError.value = ''
})

const tabCounts = computed<Record<PatientTab, number>>((): Record<PatientTab, number> => ({
  reports: patient.value?.reports.length ?? 0,
  visits: patient.value?.visits.length ?? 0,
  chats: patient.value?.chats.length ?? 0,
}))

const lastSeen = computed<string>(
  (): string => patient.value?.visits[0]?.dateLabel.split(',')[0] ?? 'None',
)

/** Links from the patient chat open a tab, a report or the edit form: ?tab=visits, ?report=<id>, ?edit=1. */
function applyQuery(): void {
  const wantedTab: unknown = route.query.tab
  if (wantedTab === 'reports' || wantedTab === 'visits' || wantedTab === 'chats') {
    tab.value = wantedTab
  }
  if (!patient.value) {
    return
  }
  if (typeof route.query.report === 'string') {
    const wanted: DoctorsPatientReport | undefined = patient.value.reports.find(
      (report: DoctorsPatientReport): boolean => report.id === route.query.report,
    )
    if (wanted && wanted.status === 'ready') {
      tab.value = 'reports'
      viewingReport.value = wanted
    }
  }
  if (route.query.edit === '1') {
    isEditOpen.value = true
  }
}

async function load(): Promise<void> {
  await patientsStore.loadPatient({ patientId: props.patient_id })
  applyQuery()
}

onMounted(load)
watch((): string => props.patient_id, load)

// ── Reports ──────────────────────────────────────────────────────────
function pickReports(): void {
  reportInput.value?.click()
}

function isAcceptedReport(file: File): boolean {
  const extension: string = file.name.split('.').pop()?.toLowerCase() ?? ''
  return (
    DOCTORS_PATIENT_REPORT_EXTENSIONS.includes(extension) &&
    file.size <= DOCTORS_PATIENT_REPORT_MAX_SIZE_MB * 1024 * 1024
  )
}

function onReportsPicked(event: Event): void {
  const input: HTMLInputElement = event.target as HTMLInputElement
  const files: File[] = Array.from(input.files ?? [])
  input.value = ''
  refusedFileName.value = ''
  for (const file of files) {
    if (!isAcceptedReport(file)) {
      refusedFileName.value = file.name
      continue
    }
    void patientsStore.uploadReport({ patientId: props.patient_id, file }).then((): void => {
      const row: DoctorsPatientReport | undefined = patient.value?.reports.find(
        (report: DoctorsPatientReport): boolean => report.title === file.name,
      )
      if (row?.status === 'ready') uiStore.showToast({ message: 'Report added and read' })
    })
  }
}

function openReport(report: DoctorsPatientReport): void {
  if (report.status === 'ready') {
    viewingReport.value = report
  }
}

function retryReport(report: DoctorsPatientReport): void {
  void patientsStore.retryReport({ patientId: props.patient_id, reportId: report.id })
}

function confirmDeleteReport(report: DoctorsPatientReport): void {
  uiStore.openConfirmDialog({
    title: 'Delete report?',
    body: `"${report.title}" will be removed from this patient. This cannot be undone.`,
    confirm_label: 'Delete',
    cancel_label: 'Cancel',
    danger: true,
    on_confirm: async (): Promise<void> => {
      try {
        await patientsStore.removeReport({ patientId: props.patient_id, reportId: report.id })
        uiStore.showToast({ message: 'Report deleted' })
      } catch {
        uiStore.showToast({ message: 'The report could not be deleted. Try again.', tone: 'error', action: { label: 'Retry', run: (): void => confirmDeleteReport(report) } })
      }
    },
  })
}

// ── Visit notes ──────────────────────────────────────────────────────
async function saveVisit(form: DoctorsPatientVisitForm): Promise<void> {
  const editing: DoctorsPatientVisit | null = editingVisit.value
  saveError.value = ''
  try {
    await patientsStore.saveVisit({ patientId: props.patient_id, visitId: editing?.id, form })
    isAddVisitOpen.value = false
    editingVisit.value = null
    uiStore.showToast({ message: editing ? 'Visit note updated' : 'Visit note added' })
  } catch {
    saveError.value = 'The visit note could not be saved. Check your connection and try again.'
  }
}

function confirmDeleteVisit(visit: DoctorsPatientVisit): void {
  editingVisit.value = null
  uiStore.openConfirmDialog({
    title: 'Delete visit note?',
    body: `The visit note from ${visit.dateLabel} will be removed. This cannot be undone.`,
    confirm_label: 'Delete',
    cancel_label: 'Cancel',
    danger: true,
    on_confirm: async (): Promise<void> => {
      try {
        await patientsStore.removeVisit({ patientId: props.patient_id, visitId: visit.id })
        uiStore.showToast({ message: 'Visit note deleted' })
      } catch {
        uiStore.showToast({ message: 'The visit note could not be deleted. Try again.', tone: 'error', action: { label: 'Retry', run: (): void => confirmDeleteVisit(visit) } })
      }
    },
  })
}

// ── Chats ────────────────────────────────────────────────────────────
async function startChat(): Promise<void> {
  if (isStartingChat.value) {
    return
  }
  isStartingChat.value = true
  try {
    const conversationId: string = await patientsStore.createChat({ patientId: props.patient_id })
    await router.push(`/patients/${props.patient_id}/chat/${conversationId}`)
  } catch {
    uiStore.showToast({ message: 'A new chat could not be started. Try again.', tone: 'error' })
  } finally {
    isStartingChat.value = false
  }
}

function confirmDeleteChat(chat: DoctorsPatientChat): void {
  uiStore.openConfirmDialog({
    title: 'Delete chat?',
    body: `"${chat.title}" will be removed from this patient. This cannot be undone.`,
    confirm_label: 'Delete',
    cancel_label: 'Cancel',
    danger: true,
    on_confirm: async (): Promise<void> => {
      try {
        await patientsStore.removeChat({ patientId: props.patient_id, chatId: chat.id })
        uiStore.showToast({ message: 'Chat deleted' })
      } catch {
        uiStore.showToast({ message: 'The chat could not be deleted. Try again.', tone: 'error', action: { label: 'Retry', run: (): void => confirmDeleteChat(chat) } })
      }
    },
  })
}

// ── The patient ──────────────────────────────────────────────────────
async function savePatient(form: DoctorsPatientForm): Promise<void> {
  saveError.value = ''
  try {
    await patientsStore.updatePatient({ patientId: props.patient_id, form })
    isEditOpen.value = false
    uiStore.showToast({ message: 'Patient details updated' })
  } catch {
    saveError.value = 'Could not save your changes. Check your connection and try again.'
  }
}

function confirmDeletePatient(): void {
  isEditOpen.value = false
  uiStore.openConfirmDialog({
    title: 'Delete this patient?',
    body: "This removes the patient's details, reports, visit notes and chats. This cannot be undone.",
    confirm_label: 'Delete patient',
    cancel_label: 'Cancel',
    danger: true,
    on_confirm: async (): Promise<void> => {
      try {
        await patientsStore.deletePatient({ patientId: props.patient_id })
        uiStore.showToast({ message: 'Patient deleted' })
        await router.push('/patients')
      } catch {
        uiStore.showToast({ message: 'The patient could not be deleted. Try again.', tone: 'error' })
      }
    },
  })
}
</script>

<template>
  <DoctorsSidebarShell>
    <DoctorsMobileTopBar :title="patient?.name ?? 'Patient'">
    </DoctorsMobileTopBar>

    <div class="doctors-page">
      <DoctorsFullPageMessage v-if="activePatientState === 'missing'" kind="patient-missing" embedded />

      <template v-else>
        <header class="doctors-page-header">
          <nav class="doctors-page-breadcrumb" aria-label="Breadcrumb">
            <RouterLink to="/patients">Patients</RouterLink>
            <span aria-hidden="true">/</span>
            <strong>{{ patient?.name ?? 'Patient' }}</strong>
          </nav>
          <div v-if="patient" class="doctors-page-header-actions">
            <button type="button" class="doctors-page-secondary doctors-patient-edit" aria-label="Edit patient" @click="isEditOpen = true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
              </svg>
              <span>Edit</span>
            </button>
          </div>
        </header>

        <div class="doctors-page-body doctors-patient-body">
          <div class="doctors-patient-wrap">
            <div v-if="activePatientState === 'failed'" class="doctors-patient-failed">
              <DoctorsAlert tone="error" title="This patient could not be loaded">
                Check your connection and try again.
                <template #action>
                  <button type="button" @click="load">Retry</button>
                </template>
              </DoctorsAlert>
            </div>

            <div v-else-if="!patient" class="doctors-patient-overview" role="status" aria-label="Loading patient">
              <div class="doctors-patient-overview-head">
                <span class="doctors-page-skeleton doctors-patient-skeleton-tile" />
                <div class="doctors-patient-overview-copy">
                  <span class="doctors-page-skeleton doctors-patient-skeleton-name" />
                  <span class="doctors-page-skeleton doctors-patient-skeleton-meta" />
                </div>
              </div>
              <span class="doctors-page-skeleton doctors-patient-skeleton-line" />
              <span class="doctors-page-skeleton doctors-patient-skeleton-line is-short" />
            </div>

            <template v-else>
              <!-- Overview -->
              <section class="doctors-patient-overview">
                <div class="doctors-patient-overview-head">
                  <div class="doctors-patient-avatar doctors-patient-overview-avatar" :class="`is-${patient.avatarTone}`">
                    {{ patient.initials }}
                  </div>
                  <div class="doctors-patient-overview-copy">
                    <h1 class="doctors-patient-overview-name">{{ patient.name }}</h1>
                    <div class="doctors-patient-overview-meta">
                      <span>{{ patient.age }} years</span>
                      <span>{{ DOCTORS_PATIENT_SEX_LABELS[patient.sex] }}</span>
                      <span v-if="patient.mrn">MRN {{ patient.mrn }}</span>
                      <span>{{ patient.addedLabel }}</span>
                    </div>
                  </div>
                </div>

                <div
                  v-if="patient.primaryConditions.length + patient.secondaryConditions.length > 0"
                  class="doctors-patient-overview-chips"
                >
                  <span
                    v-for="condition in patient.primaryConditions"
                    :key="`primary-${condition}`"
                    class="doctors-patient-chip is-primary"
                  >
                    {{ condition }}
                  </span>
                  <span
                    v-for="condition in patient.secondaryConditions"
                    :key="`secondary-${condition}`"
                    class="doctors-patient-chip"
                  >
                    {{ condition }}
                  </span>
                </div>

                <!--
                  The two everyday actions on a patient, side by side under the name.
                  New chat is the filled one; transcribing sits next to it at full size.
                -->
                <div class="doctors-patient-overview-actions">
                  <button type="button" class="doctors-patient-new-chat" :disabled="isStartingChat" @click="startChat">
                    <DoctorsIcon name="plus" :size="14" />
                    New chat
                  </button>
                  <DoctorsTranscribeButton
                    :patient-id="patient.id"
                    source="patient"
                    :label="patient.name"
                    variant="outline"
                    size="lg"
                  />
                </div>

                <dl class="doctors-patient-stats">
                  <div>
                    <dt>Reports</dt>
                    <dd>{{ patient.reports.length }}</dd>
                  </div>
                  <div>
                    <dt>Visit notes</dt>
                    <dd>{{ patient.visits.length }}</dd>
                  </div>
                  <div>
                    <dt>Conversations</dt>
                    <dd>{{ patient.chats.length }}</dd>
                  </div>
                  <div>
                    <dt>Last seen</dt>
                    <dd>{{ lastSeen }}</dd>
                  </div>
                </dl>

                <div v-if="patient.importantNotes" class="doctors-patient-important">
                  <div class="doctors-patient-important-label">Important notes</div>
                  {{ patient.importantNotes }}
                </div>
              </section>

              <!-- Tabs -->
              <div class="doctors-patient-tabs" role="tablist">
                <button
                  v-for="item in TABS"
                  :id="`patient-tab-${item.id}`"
                  :key="item.id"
                  type="button"
                  role="tab"
                  class="doctors-patient-tab"
                  :class="{ 'is-active': tab === item.id }"
                  :aria-selected="tab === item.id"
                  @click="tab = item.id"
                >
                  {{ item.label }}
                  <span class="doctors-patient-tab-count">{{ tabCounts[item.id] }}</span>
                </button>
              </div>

              <!-- Reports -->
              <div v-if="tab === 'reports'" role="tabpanel" aria-labelledby="patient-tab-reports">
                <div class="doctors-patient-tab-actions is-end">
                  <input
                    ref="reportInput"
                    class="doctors-patient-file-input"
                    type="file"
                    multiple
                    hidden
                    :accept="REPORT_ACCEPT"
                    @change="onReportsPicked"
                  />
                  <button type="button" class="doctors-page-secondary doctors-patient-add" @click="pickReports">
                    <DoctorsIcon name="plus" :size="14" />
                    Add report
                  </button>
                </div>

                <DoctorsAlert
                  v-if="refusedFileName"
                  class="doctors-patient-refused"
                  tone="warning"
                  :title="`${refusedFileName} cannot be added`"
                >
                  Reports can be PDF, Word or image files up to {{ DOCTORS_PATIENT_REPORT_MAX_SIZE_MB }} MB each.
                  <template #action>
                    <button type="button" @click="refusedFileName = ''">Dismiss</button>
                  </template>
                </DoctorsAlert>

                <div v-if="patient.reports.length === 0" class="doctors-patient-empty">
                  <div class="doctors-patient-empty-title">No reports yet</div>
                  <div class="doctors-patient-empty-copy">
                    Upload a PDF, Word document or image, up to {{ DOCTORS_PATIENT_REPORT_MAX_SIZE_MB }} MB. Reports are read so answers about this patient can use them.
                  </div>
                </div>
                <div v-else class="doctors-patient-reports">
                  <DoctorsPatientReportRow
                    v-for="report in patient.reports"
                    :key="report.id"
                    :report="report"
                    @open="openReport(report)"
                    @retry="retryReport(report)"
                    @replace="pickReports"
                    @delete="confirmDeleteReport(report)"
                  />
                </div>
              </div>

              <!-- Visit notes -->
              <div v-else-if="tab === 'visits'" role="tabpanel" aria-labelledby="patient-tab-visits">
                <div class="doctors-patient-tab-actions">
                  <DoctorsTranscribeButton
                    :patient-id="patient.id"
                    source="visit-note"
                    :label="`${patient.name} · visit note`"
                    variant="outline"
                  />
                  <button type="button" class="doctors-page-secondary doctors-patient-add" @click="isAddVisitOpen = true">
                    <DoctorsIcon name="plus" :size="14" />
                    Add visit note
                  </button>
                </div>

                <div v-if="patient.visits.length === 0" class="doctors-patient-empty">
                  <div class="doctors-patient-empty-title">No visit notes yet</div>
                  <div class="doctors-patient-empty-copy">Add a visit note to keep a timeline of this patient.</div>
                </div>
                <ol v-else class="doctors-patient-visits">
                  <li v-for="visit in patient.visits" :key="visit.id" class="doctors-patient-visit">
                    <span class="doctors-patient-visit-dot" aria-hidden="true" />
                    <div class="doctors-patient-visit-head">
                      <span class="doctors-patient-visit-date">{{ visit.dateLabel }}</span>
                      <span class="doctors-patient-visit-relative">{{ visit.relativeLabel }}</span>
                      <span class="doctors-patient-visit-actions">
                        <button type="button" class="doctors-patient-visit-edit" @click="editingVisit = visit">Edit</button>
                        <button
                          type="button"
                          class="doctors-patient-row-delete"
                          title="Delete"
                          :aria-label="`Delete visit note from ${visit.dateLabel}`"
                          @click="confirmDeleteVisit(visit)"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
                          </svg>
                        </button>
                      </span>
                    </div>
                    <div class="doctors-patient-visit-card">
                      <div class="doctors-patient-visit-notes">{{ visit.notes }}</div>
                      <div v-if="visit.plan" class="doctors-patient-visit-plan"><strong>Plan:</strong> {{ visit.plan }}</div>
                      <div v-if="visit.attachments.length > 0" class="doctors-patient-visit-attachments">
                        <span v-for="attachment in visit.attachments" :key="attachment">
                          <DoctorsIcon name="paperclip" :size="11" />
                          {{ attachment }}
                        </span>
                      </div>
                    </div>
                  </li>
                </ol>
              </div>

              <!-- Chats -->
              <div v-else role="tabpanel" aria-labelledby="patient-tab-chats">
                <div v-if="patient.chats.length === 0" class="doctors-patient-empty">
                  <div class="doctors-patient-empty-title">No chats yet</div>
                  <div class="doctors-patient-empty-copy">Start a new patient chat from the header to add one here.</div>
                </div>
                <div v-else class="doctors-patient-chats">
                  <div v-for="chat in patient.chats" :key="chat.id" class="doctors-patient-chat-row">
                    <RouterLink class="doctors-patient-chat-link" :to="`/patients/${patient.id}/chat/${chat.id}`">
                      <span class="doctors-patient-chat-icon">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                      </span>
                      <span class="doctors-patient-chat-copy">
                        <span class="doctors-patient-chat-title">{{ chat.title }}</span>
                        <span class="doctors-patient-chat-preview">{{ chat.preview }}</span>
                      </span>
                      <span class="doctors-patient-chat-time">{{ chat.timeLabel }}</span>
                    </RouterLink>
                    <button
                      type="button"
                      class="doctors-patient-row-delete doctors-patient-chat-delete"
                      title="Delete"
                      :aria-label="`Delete chat ${chat.title}`"
                      @click="confirmDeleteChat(chat)"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </template>
    </div>

    <DoctorsPatientEditDialog
      v-if="isEditOpen && patient"
      :patient="patient"
      :is-saving="isSaving"
      :error-message="saveError"
      @close="isEditOpen = false"
      @save="savePatient"
      @delete="confirmDeletePatient"
    />
    <DoctorsPatientVisitDialog
      v-if="isAddVisitOpen"
      :is-saving="isSaving"
      :error-message="saveError"
      @close="isAddVisitOpen = false"
      @save="saveVisit"
    />
    <DoctorsPatientVisitDialog
      v-if="editingVisit"
      :key="editingVisit.id"
      :visit="editingVisit"
      :is-saving="isSaving"
      :error-message="saveError"
      @close="editingVisit = null"
      @save="saveVisit"
      @delete="confirmDeleteVisit(editingVisit)"
    />
    <DoctorsPatientReportViewer
      v-if="viewingReport && patient"
      :key="viewingReport.id"
      :patient-id="patient.id"
      :patient-name="patient.name"
      :report="viewingReport"
      @close="viewingReport = null"
    />
  </DoctorsSidebarShell>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;
@use '@/assets/css/doctors-page' as page;

@include page.styles;

.doctors-patient-edit,
.doctors-patient-new-chat,
.doctors-patient-add {
  height: 36px;
  padding: 0 12px;
  gap: 6px;
}

.doctors-patient-body {
  padding: 0;
}

.doctors-patient-wrap {
  max-width: 960px;
  margin: 0 auto;
  padding: 28px 40px 80px;
}

// ── Overview card ────────────────────────────────────────────────────
.doctors-patient-overview {
  margin-bottom: 24px;
  padding: 24px 28px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--card-radius);
  background-color: var(--bg-primary);
}

.doctors-patient-overview-head {
  display: flex;
  align-items: flex-start;
  gap: 18px;
  margin-bottom: 20px;
}

.doctors-patient-overview-avatar {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-xl);
  @include m.text-xl;
}

.doctors-patient-overview-copy {
  flex: 1;
  min-width: 0;
}

.doctors-patient-overview-name {
  margin: 0 0 4px;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.025em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @include m.display-xs;
}

.doctors-patient-overview-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  color: var(--text-tertiary);
  font-weight: 500;
  @include m.text-sm;

  span + span::before {
    margin: 0 6px;
    color: var(--text-quaternary);
    content: '·';
  }
}

.doctors-patient-overview-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 20px;

  .doctors-patient-chip {
    padding: 4px 10px;
  }
}

.doctors-patient-overview-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.doctors-patient-new-chat {
  @include m.button-primary;
  height: 44px;
  padding: 0 18px;
}

@media (max-width: 767px) {
  .doctors-patient-overview-actions > * {
    flex: 1 1 0;
  }
}

.doctors-patient-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin: 0;
  padding-top: 20px;
  border-top: 1px solid var(--border-secondary);

  dt {
    margin-bottom: 4px;
    color: var(--text-tertiary);
    font-weight: 600;
    @include m.text-xs;
  }

  dd {
    margin: 0;
    color: var(--text-primary);
    font-weight: 600;
    letter-spacing: -0.01em;
    @include m.text-md;
  }
}

.doctors-patient-important {
  margin-top: 20px;
  padding: 14px 16px;
  border: 1px solid color-mix(in srgb, var(--fg-warning-primary) 30%, transparent);
  border-radius: var(--radius-xl);
  background-color: var(--bg-warning-primary);
  color: var(--text-warning-primary);
  @include m.text-sm;
}

.doctors-patient-important-label {
  margin-bottom: 6px;
  color: var(--fg-warning-primary);
  font-weight: 600;
  @include m.text-xs;
}

// ── Tabs ─────────────────────────────────────────────────────────────
.doctors-patient-tabs {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
  border-bottom: 1px solid var(--border-secondary);
  overflow-x: auto;
}

.doctors-patient-tab {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  margin-bottom: -1px;
  padding: 0 4px 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--tab-fg);
  font-weight: 600;
  white-space: nowrap;
  transition: color 0.15s ease;
  @include m.text-sm;
  @include m.focus-visible-ring;

  &:hover {
    color: var(--text-secondary);
  }

  &.is-active {
    border-bottom-color: var(--tab-border-active);
    color: var(--tab-fg-active);

    .doctors-patient-tab-count {
      border-color: var(--tab-count-border-active);
      background-color: var(--tab-count-bg-active);
      color: var(--tab-count-fg-active);
    }
  }
}

.doctors-patient-tab-count {
  padding: 2px 8px;
  border: 1px solid var(--border-badge-gray);
  border-radius: var(--radius-full);
  background-color: var(--bg-badge-gray);
  color: var(--text-badge-gray);
  font-weight: 500;
  @include m.text-xs;
}

.doctors-patient-tab-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;

  &.is-end {
    justify-content: flex-end;
  }
}

.doctors-patient-refused {
  margin-bottom: 12px;
}

.doctors-patient-failed {
  margin-bottom: 24px;
}

.doctors-patient-empty {
  padding: 40px 24px;
  border: 1px dashed var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  text-align: center;
}

.doctors-patient-empty-title {
  margin-bottom: 4px;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-patient-empty-copy {
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-patient-reports {
  overflow: hidden;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
}

// The small bin that appears when a row is pointed at.
.doctors-patient-row-delete {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-tertiary);
  opacity: 0;
  transition: opacity 0.15s ease, background-color 0.15s ease, color 0.15s ease;

  &:hover {
    background-color: var(--bg-error-primary);
    color: var(--text-error-primary);
  }

  &:focus-visible {
    opacity: 1;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  // No pointer to hover with: keep the control in view.
  @media (hover: none) {
    opacity: 1;
  }
}

// ── Visit notes timeline ─────────────────────────────────────────────
.doctors-patient-visits {
  position: relative;
  margin: 0;
  padding: 0 0 0 40px;
  list-style: none;

  &::before {
    position: absolute;
    top: 20px;
    bottom: 20px;
    left: 8px;
    width: 2px;
    background-color: var(--bg-quaternary);
    content: '';
  }
}

.doctors-patient-visit {
  position: relative;

  & + & {
    margin-top: 28px;
  }

  &:hover .doctors-patient-visit-edit,
  &:hover .doctors-patient-row-delete {
    opacity: 1;
  }
}

.doctors-patient-visit-dot {
  position: absolute;
  top: 8px;
  left: -37px;
  z-index: 1;
  width: 12px;
  height: 12px;
  border: 2.5px solid var(--border-accent);
  border-radius: var(--radius-full);
  background-color: var(--bg-primary);
}

.doctors-patient-visit-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 10px;
}

.doctors-patient-visit-date {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-patient-visit-relative {
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-patient-visit-actions {
  display: flex;
  align-items: center;
  align-self: center;
  gap: 4px;
  margin-left: auto;
}

.doctors-patient-visit-edit {
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--radius-md);
  background-color: transparent;
  color: var(--text-tertiary);
  font-weight: 600;
  opacity: 0;
  transition: opacity 0.15s ease, background-color 0.15s ease, color 0.15s ease;
  @include m.text-xs;

  &:hover {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
  }

  &:focus-visible {
    opacity: 1;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (hover: none) {
    opacity: 1;
  }
}

.doctors-patient-visit-card {
  padding: 16px 18px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  @include m.text-sm;
}

.doctors-patient-visit-notes {
  white-space: pre-line;
}

.doctors-patient-visit-plan {
  margin-top: 8px;

  strong {
    font-weight: 600;
  }
}

.doctors-patient-visit-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-tertiary);

  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 8px;
    border-radius: var(--radius-md);
    background-color: var(--bg-tertiary);
    color: var(--text-secondary);
    font-weight: 500;
    @include m.text-xs;
  }
}

// ── Chats ────────────────────────────────────────────────────────────
.doctors-patient-chats {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.doctors-patient-chat-row {
  position: relative;

  &:hover .doctors-patient-row-delete {
    opacity: 1;
  }
}

.doctors-patient-chat-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-primary);
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;

  &:hover {
    border-color: var(--border-primary);
    box-shadow: var(--shadow-sm);
    transform: translateY(-1px);
  }
}

.doctors-patient-chat-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--radius-xl);
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
}

.doctors-patient-chat-copy {
  display: block;
  flex: 1;
  min-width: 0;
}

.doctors-patient-chat-title,
.doctors-patient-chat-preview {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doctors-patient-chat-title {
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.01em;
  @include m.text-sm;
}

.doctors-patient-chat-preview {
  margin-top: 2px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-patient-chat-time {
  flex-shrink: 0;
  margin-right: 32px;
  color: var(--text-tertiary);
  font-weight: 500;
  @include m.text-xs;
}

.doctors-patient-chat-delete {
  position: absolute;
  top: 50%;
  right: 12px;
  transform: translateY(-50%);
}

// ── Loading ──────────────────────────────────────────────────────────
.doctors-patient-skeleton-tile {
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: var(--radius-xl);
}

.doctors-patient-skeleton-name {
  width: 40%;
  height: 24px;
  margin-bottom: 10px;
}

.doctors-patient-skeleton-meta {
  width: 60%;
  height: 14px;
}

.doctors-patient-skeleton-line {
  width: 100%;
  height: 14px;
  margin-bottom: 10px;

  &.is-short {
    width: 55%;
    margin-bottom: 0;
  }
}

@include m.below-md {
  .doctors-patient-wrap {
    padding: 20px 16px 80px;
  }

  .doctors-patient-overview {
    margin-bottom: 20px;
    padding: 20px;
  }

  .doctors-patient-overview-head {
    gap: 16px;
    margin-bottom: 16px;
  }

  .doctors-patient-overview-avatar {
    width: 56px;
    height: 56px;
    @include m.text-lg;
  }

  .doctors-patient-overview-name {
    @include m.text-xl;
  }

  .doctors-patient-overview-meta {
    @include m.text-xs;
  }

  .doctors-patient-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .doctors-patient-tabs {
    margin-inline: -16px;
    margin-bottom: 20px;
    padding-inline: 16px;
  }

  .doctors-patient-visits {
    padding-left: 28px;

    &::before {
      left: 6px;
    }
  }

  .doctors-patient-visit-dot {
    left: -28px;
  }
}
</style>
