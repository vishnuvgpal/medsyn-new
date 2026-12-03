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
.doctors-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  width: 100%;
  padding: 1.125rem 1rem;
  border: 1.5px dashed var(--medask-ink-300, #ccd3e0);
  border-radius: 0.875rem;
  background-color: #fff;
  color: var(--medask-ink-500);
  text-align: center;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.doctors-dropzone:hover,
.doctors-dropzone.is-dragover {
  border-color: var(--medask-teal-500);
  background-color: var(--medask-teal-50);
  color: var(--medask-teal-600);
}

.doctors-dropzone-title {
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--medask-ink-800);
}

.doctors-dropzone.is-dragover .doctors-dropzone-title,
.doctors-dropzone:hover .doctors-dropzone-title {
  color: var(--medask-teal-600);
}

.doctors-dropzone-hint {
  font-size: 0.71875rem;
  line-height: 1.45;
}

.doctors-dropzone-input {
  display: none;
}
</style>
