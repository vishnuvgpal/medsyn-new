import { useRouter } from 'vue-router'
import type { Router } from 'vue-router'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import type {
  ChatAccessTicket,
  CreateConversationResult,
} from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

/** Files submitted in one empty-route gesture. */
export interface CoordinateUploadsOptions {
  readonly files: File[]
  readonly attachToComposer: boolean
}
interface UploadBatchOrigin {
  readonly conversationId: string
  readonly chatAccessTicket: ChatAccessTicket
}
interface UploadBatchOptions
  extends UploadBatchOrigin, CoordinateUploadsOptions {}
/** Navigation and uploads for one new conversation. */
export interface NewConversationUploadCoordinator {
  /** Create, navigate, then upload sequentially while the creating sign-in remains current.
   * @param options - Files and composer origin; empty batches do nothing.
   * @returns Completion; creation/navigation errors show the existing toast.
   */
  coordinateUploads(options: CoordinateUploadsOptions): Promise<void>
}
/** Bind attach-first navigation to this view, but upload authority to the creating sign-in.
 * @returns The coordinator; sign-out silently ends a batch before its next step.
 */
export function useNewConversationUploadCoordinator(): NewConversationUploadCoordinator {
  const router: Router = useRouter()
  const chatStore: ReturnType<typeof useMedaskDoctorsChatStore> =
    useMedaskDoctorsChatStore()
  const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
    useMedaskDoctorsUiStore()
  async function coordinateUploads(
    options: CoordinateUploadsOptions,
  ): Promise<void> {
    if (options.files.length === 0) return
    const origin: UploadBatchOrigin | null = await createAndNavigate()
    if (origin !== null) await uploadBatch({ ...origin, ...options })
  }
  async function createAndNavigate(): Promise<UploadBatchOrigin | null> {
    try {
      const creation: CreateConversationResult =
        await chatStore.createConversationForUpload()
      if (creation.kind === 'rejected') return null
      const origin: UploadBatchOrigin = {
        conversationId: creation.conversation.id,
        chatAccessTicket: creation.chatAccessTicket,
      }
      chatStore.beginUploadHandoff(origin)
      await router.replace(`/chat/${origin.conversationId}`)
      return isUploadBatchCurrent(origin) ? origin : null
    } catch (error: unknown) {
      uiStore.showToast({
        message: `Could not start the conversation for this upload — ${error instanceof Error ? error.message : 'try again'}`,
      })
      return null
    }
  }
  async function uploadBatch(options: UploadBatchOptions): Promise<void> {
    try {
      for (const file of options.files) {
        if (!isUploadBatchCurrent(options)) return
        await chatStore.uploadConversationDocument({ ...options, file })
      }
    } finally {
      chatStore.endUploadHandoff(options)
    }
  }
  function isUploadBatchCurrent(options: UploadBatchOrigin): boolean {
    return chatStore.isChatAccessCurrent(options)
  }
  return { coordinateUploads }
}
