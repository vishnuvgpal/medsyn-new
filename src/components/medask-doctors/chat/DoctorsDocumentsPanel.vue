<script setup lang="ts">
import { computed, ref } from 'vue'

import DoctorsDocumentCard from '@/components/medask-doctors/chat/DoctorsDocumentCard.vue'
import DoctorsDropzone from '@/components/medask-doctors/chat/DoctorsDropzone.vue'
import DoctorsSourceCitationList from '@/components/medask-doctors/chat/DoctorsSourceCitationList.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import type {
  ReadonlyDoctorsCitation,
  DoctorsConversationDocument,
} from '@/types/medaskDoctors'
import {
  CONVERSATION_DOCUMENT_ALLOWED_EXTENSIONS,
  CONVERSATION_DOCUMENT_MAX_SIZE_MB,
  formatDocumentSize,
} from '@/types/medaskDoctors'

const props = defineProps<{
  conversationId: string
  conversationDocuments: DoctorsConversationDocument[]
  isOpen: boolean
  citations: readonly ReadonlyDoctorsCitation[]
  doctorId: string
  deployEnv: string
}>()

const emit = defineEmits<{
  close: []
  attach: [payload: { conversationDocumentId: string }]
  uploadFiles: [payload: { files: File[] }]
}>()

const chatStore = useMedaskDoctorsChatStore()

type DoctorsDocumentsPanelTab = 'documents' | 'sources'
const activeTab = ref<DoctorsDocumentsPanelTab>('documents')

const readyDocuments = computed<DoctorsConversationDocument[]>(() =>
  props.conversationDocuments.filter(
    (candidate: DoctorsConversationDocument): boolean =>
      candidate.status !== 'failed',
  ),
)

const totalSizeInBytes = computed<number>(() =>
  readyDocuments.value.reduce(
    (sum: number, candidate: DoctorsConversationDocument): number =>
      sum + (candidate.documentSizeInBytes ?? 0),
    0,
  ),
)

const subtitle = computed<string>(
  (): string =>
    `${readyDocuments.value.length} ${readyDocuments.value.length === 1 ? 'document' : 'documents'} · ` +
    formatDocumentSize({ documentSizeInBytes: totalSizeInBytes.value }),
)

const isEmpty = computed<boolean>(
  (): boolean => props.conversationDocuments.length === 0,
)

// Key prefix only — deliberately NOT the bucket name. The client cannot know
// the bucket: the server reads it from MEDASK_OBJECT_STORAGE_BUCKET, which is
// `sentinel-development` in development.env and `sentinel-test` in test.env,
// while MEDASK_DEPLOY_ENV is `local` / `test`. Rendering
// `sentinel-${deployEnv}` would show `sentinel-local` for objects that
// actually live in `sentinel-development`. A transparency affordance that can
// display a false value is worse than a shorter true one.
const storagePathPrefix = computed<string>(
  (): string =>
    `${props.deployEnv}/medask_doctors_backend/conversation_files/` +
    `doctors/${props.doctorId}/conversations/${props.conversationId}/`,
)

function selectTab(params: { tab: DoctorsDocumentsPanelTab }): void {
  activeTab.value = params.tab
}

async function onPanelFiles(params: { files: File[] }): Promise<void> {
  if (!props.conversationId) {
    emit('uploadFiles', { files: params.files })
    return
  }
  for (const file of params.files) {
    await chatStore.uploadConversationDocument({
      conversationId: props.conversationId,
      file,
      attachToComposer: false,
    })
  }
}

async function onRemove(params: {
  conversationDocumentId: string
}): Promise<void> {
  await chatStore.removeConversationDocument({
    conversationId: props.conversationId,
    conversationDocumentId: params.conversationDocumentId,
  })
}

function onAttach(params: { conversationDocumentId: string }): void {
  emit('attach', { conversationDocumentId: params.conversationDocumentId })
}
</script>

<template>
  <aside
    class="doctors-docs-panel"
    :class="{ 'is-open': props.isOpen }"
    aria-label="Conversation documents"
  >
    <header class="doctors-docs-header">
      <div class="doctors-docs-header-row">
        <div>
          <div class="doctors-docs-title">Conversation files</div>
          <div class="doctors-docs-subtitle">{{ subtitle }}</div>
        </div>
        <button
          type="button"
          class="doctors-docs-close"
          aria-label="Hide documents panel"
          @click="emit('close')"
        >
          <DoctorsIcon name="close" :size="16" />
        </button>
      </div>

      <div class="doctors-docs-tabs" role="tablist" aria-label="Panel sections">
        <button
          type="button"
          class="doctors-docs-tab"
          :class="{ 'is-active': activeTab === 'documents' }"
          role="tab"
          :aria-selected="activeTab === 'documents'"
          @click="selectTab({ tab: 'documents' })"
        >
          Documents
          <span class="doctors-docs-tab-count">{{
            readyDocuments.length
          }}</span>
        </button>
        <button
          type="button"
          class="doctors-docs-tab"
          :class="{ 'is-active': activeTab === 'sources' }"
          role="tab"
          :aria-selected="activeTab === 'sources'"
          @click="selectTab({ tab: 'sources' })"
        >
          Sources
          <span class="doctors-docs-tab-count">{{
            props.citations.length
          }}</span>
        </button>
      </div>
    </header>

    <div
      class="doctors-docs-body"
      tabindex="0"
      role="region"
      aria-label="Documents and sources"
    >
      <div
        v-show="activeTab === 'documents'"
        class="doctors-docs-tabpanel"
        role="tabpanel"
      >
        <DoctorsDropzone
          :accept-extensions="CONVERSATION_DOCUMENT_ALLOWED_EXTENSIONS"
          :max-size-mb="CONVERSATION_DOCUMENT_MAX_SIZE_MB"
          label="Drop files or click to upload"
          @files="onPanelFiles"
        />

        <div v-if="!isEmpty" class="doctors-docs-group-label">
          <span>In this conversation</span>
          <span class="doctors-docs-group-meta">
            {{ readyDocuments.length }}
            {{ readyDocuments.length === 1 ? 'file' : 'files' }}
          </span>
        </div>

        <div class="doctors-doc-list">
          <DoctorsDocumentCard
            v-for="conversationDocument in props.conversationDocuments"
            :key="conversationDocument.id"
            :conversation-document="conversationDocument"
            @remove="onRemove"
            @attach="onAttach"
          />
        </div>

        <div v-if="isEmpty" class="doctors-docs-empty">
          <DoctorsIcon name="document" :size="22" />
          <span class="doctors-docs-empty-title">No documents yet</span>
          <span class="doctors-docs-empty-body">
            Attach a discharge summary, prescription, or scan report and MedAsk
            will read it alongside your question.
          </span>
        </div>
      </div>

      <div
        v-show="activeTab === 'sources'"
        class="doctors-docs-tabpanel"
        role="tabpanel"
      >
        <DoctorsSourceCitationList :citations="props.citations" />
      </div>
    </div>

    <footer v-if="props.conversationId" class="doctors-docs-footer">
      <div class="doctors-docs-footer-label">Stored at</div>
      <div class="doctors-docs-footer-path">{{ storagePathPrefix }}</div>
    </footer>
  </aside>
</template>

<style scoped lang="scss">
.doctors-docs-panel {
  display: none;
  flex-direction: column;
  width: var(--docs-panel-width);
  flex-shrink: 0;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  border-left: 1px solid var(--medask-ink-200);
  background-color: var(--medask-ink-50);
}

.doctors-docs-panel.is-open {
  display: flex;
}

.doctors-docs-header {
  flex-shrink: 0;
  padding: 1.125rem 1.25rem 0;
  border-bottom: 1px solid var(--medask-ink-200);
  background-color: #fff;
}

.doctors-docs-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.doctors-docs-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-docs-subtitle {
  margin-top: 0.25rem;
  font-size: 0.78125rem;
  color: var(--medask-ink-500);
}

.doctors-docs-close {
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 0.625rem;
  background-color: transparent;
  color: var(--medask-ink-500);
}

.doctors-docs-close:hover {
  background-color: var(--medask-ink-100);
}

.doctors-docs-tabs {
  display: flex;
  gap: 1.25rem;
  margin-top: 0.875rem;
}

.doctors-docs-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0 0 0.6875rem;
  border: 0;
  border-bottom: 2px solid transparent;
  background-color: transparent;
  color: var(--medask-ink-500);
  font-size: 0.8125rem;
  font-weight: 600;
}

.doctors-docs-tab:hover {
  color: var(--medask-ink-800);
}

.doctors-docs-tab.is-active {
  border-bottom-color: var(--medask-teal-500);
  color: var(--medask-ink-900);
}

.doctors-docs-tab-count {
  padding: 0.0625rem 0.375rem;
  border-radius: 999px;
  background-color: var(--medask-ink-100);
  color: var(--medask-ink-500);
  font-size: 0.6875rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.doctors-docs-tab.is-active .doctors-docs-tab-count {
  background-color: var(--medask-teal-50);
  color: var(--medask-teal-600);
}

.doctors-docs-body {
  flex: 1 1 0;
  min-height: 4rem;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overflow-wrap: anywhere;
  padding: 1rem;
}

.doctors-docs-body:focus-visible {
  outline: 2px solid var(--medask-blue-action);
  outline-offset: -2px;
}

.doctors-docs-group-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 1.25rem 0 0.625rem;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--medask-teal-600);
}

.doctors-docs-group-meta {
  letter-spacing: 0;
  text-transform: none;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--medask-ink-400);
  font-variant-numeric: tabular-nums;
}

.doctors-doc-list {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.doctors-docs-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  padding: 1.75rem 1rem;
  text-align: center;
  color: var(--medask-ink-400);
}

.doctors-docs-empty-title {
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--medask-ink-700);
}

.doctors-docs-empty-body {
  max-width: 15rem;
  font-size: 0.71875rem;
  line-height: 1.5;
}

.doctors-docs-footer {
  flex-shrink: 0;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--medask-ink-200);
  background-color: #fff;
}

.doctors-docs-footer-label {
  font-size: 0.625rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--medask-ink-400);
}

.doctors-docs-footer-path {
  margin-top: 0.3125rem;
  font-family:
    ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace;
  font-size: 0.625rem;
  line-height: 1.5;
  color: var(--medask-ink-500);
  word-break: break-all;
}

@media (max-width: 980px) {
  .doctors-docs-panel {
    /* Fixed drawer allocation replaces desktop flex sizing. Viewport units
       provide the definite mobile bound; dvh follows toolbars, vh is fallback. */
    height: 100vh;
    height: 100dvh;
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 1100;
    width: min(var(--docs-panel-width), 90vw);
    box-shadow: -12px 0 32px rgba(0, 0, 0, 0.18);
    transform: translateX(100%);
    transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .doctors-docs-panel.is-open {
    display: flex;
    transform: translateX(0);
  }
}
</style>
