/**
 * Shared client-side validation for ConversationDocument uploads (feature 44).
 *
 * The extension allow-list, the legacy `.doc` special case, the size cap and
 * the rejection toast copy live in exactly one place — both
 * `DoctorsDropzone.vue` and `DoctorsComposer.vue` consume this composable, so
 * the two upload entry points can never drift apart.
 */
import {
  CONVERSATION_DOCUMENT_ALLOWED_EXTENSIONS,
  CONVERSATION_DOCUMENT_MAX_SIZE_MB,
} from '@/types/medaskDoctors'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

/**
 * Derive the lower-cased extension of a file name.
 *
 * @param params.documentName - The file name as supplied by the browser.
 * @returns The lower-cased extension, or an empty string when absent.
 */
export function conversationDocumentExtensionOf(params: { documentName: string }): string {
  const parts: string[] = params.documentName.split('.')
  return parts.length > 1 ? (parts.pop() as string).toLowerCase() : ''
}

/**
 * Client-side ConversationDocument upload validation.
 *
 * @returns A `partitionConversationDocumentFiles` helper that toasts one
 *   rejection per invalid file and returns only the accepted files.
 */
export interface RejectedConversationDocumentFile {
  readonly documentName: string
  readonly reason: string
}

export function useConversationDocumentUploads(): {
  partitionConversationDocumentFiles: (params: { files: File[]; silent?: boolean }) => {
    accepted: File[]
    rejected: RejectedConversationDocumentFile[]
  }
} {
  const uiStore = useMedaskDoctorsUiStore()

  function rejectionReason(params: { file: File }): string | null {
    const extension: string = conversationDocumentExtensionOf({ documentName: params.file.name })
    if (extension === 'doc') {
      return 'Legacy Word format (.doc) is not supported — save as .docx or PDF'
    }
    if (!CONVERSATION_DOCUMENT_ALLOWED_EXTENSIONS.includes(extension)) {
      return 'Unsupported file type'
    }
    if (params.file.size > CONVERSATION_DOCUMENT_MAX_SIZE_MB * 1024 * 1024) {
      return `File exceeds the ${CONVERSATION_DOCUMENT_MAX_SIZE_MB} MB limit`
    }
    return null
  }

  /**
   * `silent` skips the toast, for a caller that shows the refusal itself
   * (the composer shows it inside the question box).
   */
  function partitionConversationDocumentFiles(params: { files: File[]; silent?: boolean }): {
    accepted: File[]
    rejected: RejectedConversationDocumentFile[]
  } {
    const accepted: File[] = []
    const rejected: RejectedConversationDocumentFile[] = []
    for (const file of params.files) {
      const reason: string | null = rejectionReason({ file })
      if (reason !== null) {
        rejected.push({ documentName: file.name, reason })
        if (!params.silent) {
          uiStore.showToast({ message: reason })
        }
        continue
      }
      accepted.push(file)
    }
    return { accepted, rejected }
  }

  return { partitionConversationDocumentFiles }
}
