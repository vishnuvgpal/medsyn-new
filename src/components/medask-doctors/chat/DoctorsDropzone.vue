<script setup lang="ts">
import { computed, ref } from 'vue'

import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { useConversationDocumentUploads } from '@/composables/useConversationDocumentUploads'

const props = defineProps<{
  acceptExtensions: readonly string[]
  maxSizeMb: number
  label: string
}>()

const emit = defineEmits<{
  files: [payload: { files: File[] }]
}>()

const { partitionConversationDocumentFiles } = useConversationDocumentUploads()

const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragOver = ref<boolean>(false)

const acceptAttribute = computed<string>(
  (): string => props.acceptExtensions.map((extension: string): string => `.${extension}`).join(','),
)

function openFilePicker(): void {
  fileInputRef.value?.click()
}

function emitFiles(params: { files: File[] }): void {
  const { accepted }: { accepted: File[] } = partitionConversationDocumentFiles({
    files: params.files,
  })
  if (accepted.length === 0) {
    return
  }
  emit('files', { files: accepted })
}

function onDragEnter(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = true
}

function onDragOver(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = true
}

function onDragLeave(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = false
}

function onDrop(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = false
  const files: File[] = Array.from(event.dataTransfer?.files ?? [])
  emitFiles({ files })
}

function onInputChange(event: Event): void {
  const input: HTMLInputElement = event.target as HTMLInputElement
  const files: File[] = Array.from(input.files ?? [])
  emitFiles({ files })
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}
</script>

<template>
  <button
    type="button"
    class="doctors-dropzone"
    :class="{ 'is-dragover': isDragOver }"
    @click="openFilePicker"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent="onDragOver"
    @dragleave.prevent="onDragLeave"
    @drop.prevent="onDrop"
  >
    <DoctorsIcon name="upload" :size="20" />
    <span class="doctors-dropzone-title">{{ props.label }}</span>
    <span class="doctors-dropzone-hint">
      PDF, DOCX, TXT, MD, JPG, PNG, SVG, WEBP · up to {{ props.maxSizeMb }} MB each
    </span>
  </button>
  <input
    ref="fileInputRef"
    type="file"
    multiple
    class="doctors-dropzone-input"
    :accept="acceptAttribute"
    @change="onInputChange"
  />
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  padding: 20px 16px;
  border: 1px dashed var(--border-primary);
  border-radius: var(--radius-xl);
  background-color: var(--bg-secondary);
  color: var(--text-tertiary);
  text-align: center;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  @include m.focus-visible-ring;

  &:hover {
    border-color: var(--border-accent);
  }

  &.is-dragover {
    border-color: var(--border-accent);
    background-color: var(--bg-accent-subtle);
  }
}

.doctors-dropzone-title {
  margin-top: 8px;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-dropzone-hint {
  margin-top: 2px;
  color: var(--text-tertiary);
  @include m.text-xs;
}

.doctors-dropzone-input {
  display: none;
}
</style>
