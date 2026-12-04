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
          aria-label="Hide files panel"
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
            Attach a discharge summary, prescription, or scan report and MedSyn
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
        <div v-if="props.citations.length === 0" class="doctors-docs-empty is-sources">
          <span class="doctors-docs-empty-title">No sources yet</span>
          <span class="doctors-docs-empty-body">
            The guidelines and papers an answer cites are listed here.
          </span>
        </div>
      </div>
    </div>

  </aside>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-docs-panel {
  display: none;
  flex-direction: column;
  width: var(--docs-panel-width);
  flex-shrink: 0;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  border-left: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-docs-panel.is-open {
  display: flex;
}

.doctors-docs-header {
  flex-shrink: 0;
  padding: 16px 20px 0;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-docs-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.doctors-docs-title {
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-md;
}

.doctors-docs-subtitle {
  margin-top: 2px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-docs-close {
  flex-shrink: 0;
  @include m.button-icon(32px);
}

.doctors-docs-tabs {
  display: flex;
  gap: 20px;
  margin-top: 12px;
}

.doctors-docs-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: -1px;
  padding: 0 0 10px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--text-tertiary);
  font-weight: 600;
  white-space: nowrap;
  transition: color 0.15s ease, border-color 0.15s ease;
  @include m.text-sm;

  &:hover {
    color: var(--text-primary);
  }

  &.is-active {
    border-bottom-color: var(--border-accent);
    color: var(--text-primary);
  }
}

.doctors-docs-tab-count {
  padding: 0 6px;
  border-radius: var(--radius-full);
  background-color: var(--bg-tertiary);
  color: var(--text-tertiary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  @include m.text-xs;
}

.doctors-docs-tab.is-active .doctors-docs-tab-count {
  background-color: var(--bg-accent-subtle);
  color: var(--text-accent);
}

.doctors-docs-body {
  flex: 1 1 0;
  min-height: 4rem;
  min-width: 0;
  padding: 16px 20px;
  overflow-y: auto;
  overflow-x: hidden;
  overflow-wrap: anywhere;
}

.doctors-docs-body:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -2px;
}

.doctors-docs-group-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20px 0 8px;
  color: var(--text-tertiary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-docs-group-meta {
  font-weight: 500;
}

.doctors-doc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.doctors-docs-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 32px;
  padding: 0 16px;
  color: var(--text-quaternary);
  text-align: center;
}

.doctors-docs-empty-title {
  margin-top: 8px;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-docs-empty-body {
  margin-top: 4px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

@media (max-width: 980px) {
  .doctors-docs-panel {
    display: flex;
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 1100;
    width: min(var(--docs-panel-width), 100vw);
    box-shadow: var(--shadow-xl);
    @include m.raised-surface;
    transform: translateX(100%);
    transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .doctors-docs-panel.is-open {
    transform: translateX(0);
  }
}

@media (max-width: 767px) {
  .doctors-docs-panel {
    width: 100vw;
    border-left: 0;
  }
}
</style>
