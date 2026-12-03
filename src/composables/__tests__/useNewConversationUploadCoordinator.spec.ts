import type { Deferred } from '@/lib/__tests__/chatStreamTestDoubles'
import type { DoctorsConversationDocument } from '@/types/medaskDoctors'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import {
  createChatApi,
  createChatTestStore,
  createDeferred,
} from '@/lib/__tests__/chatStreamTestDoubles'
import { useNewConversationUploadCoordinator } from '@/composables/useNewConversationUploadCoordinator'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type {
  MedaskDoctorsApiConversationDocument,
  MedaskDoctorsApiCreatedConversation,
} from '@/types/medaskDoctors'
const replace: ReturnType<typeof vi.fn> = vi.fn()
vi.mock(
  'vue-router',
  async (
    importOriginal: <T extends unknown = unknown>() => Promise<T>,
  ): Promise<
    Omit<typeof import('vue-router'), 'useRouter'> & {
      useRouter: () => { replace: typeof replace }
    }
  > => {
    const actual: typeof import('vue-router') =
      await importOriginal<typeof import('vue-router')>()
    return {
      ...actual,
      useRouter: (): { replace: typeof replace } => ({ replace }),
    }
  },
)
/** API document produced by the upload boundary. */
function uploaded(name: string): MedaskDoctorsApiConversationDocument {
  return {
    id: name,
    conversation_id: 'C',
    document_name: name,
    document_type: 'pdf',
    document_size_in_mb: 1,
    document_size_in_bytes: 3,
    created_at: null,
    updated_at: null,
  }
}
afterEach((): void => {
  replace.mockReset()
  vi.restoreAllMocks()
})
describe('useNewConversationUploadCoordinator', (): void => {
  it('creates, records the handoff, replaces the route, then uploads', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const events: string[] = []
    api.conversations.create = async (): Promise<{
      conversation_id: string
      lattice_conversation_id: null
      title: null
      created_at: null
    }> => {
      events.push('create')
      return {
        conversation_id: 'C',
        lattice_conversation_id: null,
        title: null,
        created_at: null,
      }
    }
    replace.mockImplementation(async (): Promise<void> => {
      expect(store.uploadHandoff?.conversationId).toBe('C')
      events.push('handoff', 'replace')
    })
    api.conversationDocuments.upload = async (options: {
      conversationId: string
      file: File
      onProgress?: (percent: number) => void
    }): Promise<MedaskDoctorsApiConversationDocument> => {
      expect(options.conversationId).toBe('C')
      events.push('upload')
      return uploaded(options.file.name)
    }
    await useNewConversationUploadCoordinator().coordinateUploads({
      files: [new File(['pdf'], 'report.pdf')],
      attachToComposer: true,
    })
    expect(events).toEqual(['create', 'handoff', 'replace', 'upload'])
    expect(replace).toHaveBeenCalledWith('/chat/C')
    expect(store.conversationDocuments[0]?.id).toBe('report.pdf')
    expect(store.pendingAttachmentIds).toEqual(['report.pdf'])
  })
  it('shares one created id across concurrent coordinator uploads', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const creation: Deferred<MedaskDoctorsApiCreatedConversation> =
      createDeferred<MedaskDoctorsApiCreatedConversation>()
    let creates: number = 0
    api.conversations.create =
      (): Promise<MedaskDoctorsApiCreatedConversation> => {
        creates += 1
        return creation.promise
      }
    const uploads: string[] = []
    api.conversationDocuments.upload = async (options: {
      conversationId: string
      file: File
      onProgress?: (percent: number) => void
    }): Promise<MedaskDoctorsApiConversationDocument> => {
      uploads.push(options.file.name)
      return uploaded(options.file.name)
    }
    replace.mockResolvedValue(undefined)
    const coordinator: ReturnType<typeof useNewConversationUploadCoordinator> =
      useNewConversationUploadCoordinator()
    const first: Promise<void> = coordinator.coordinateUploads({
      files: [new File(['a'], 'first.pdf')],
      attachToComposer: true,
    })
    const second: Promise<void> = coordinator.coordinateUploads({
      files: [new File(['b'], 'second.pdf')],
      attachToComposer: false,
    })
    creation.resolve({
      conversation_id: 'C',
      lattice_conversation_id: null,
      title: null,
      created_at: null,
    })
    await Promise.all([first, second])
    expect(creates).toBe(1)
    expect(uploads).toEqual(['first.pdf', 'second.pdf'])
    expect(
      store.conversationDocuments.map(
        (document: DoctorsConversationDocument): string => document.id,
      ),
    ).toEqual(['first.pdf', 'second.pdf'])
  })
  it('does not upload when navigation fails after conversation creation', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    let uploads: number = 0
    api.conversationDocuments.upload =
      async (): Promise<MedaskDoctorsApiConversationDocument> => {
        uploads += 1
        return uploaded('bad')
      }
    replace.mockRejectedValue(new Error('navigation failed'))
    await useNewConversationUploadCoordinator().coordinateUploads({
      files: [new File(['a'], 'report.pdf')],
      attachToComposer: false,
    })
    expect(uploads).toBe(0)
    expect(store.conversationDocuments).toEqual([])
    expect(
      useMedaskDoctorsUiStore().toastQueue[
        useMedaskDoctorsUiStore().toastQueue.length - 1
      ]?.message,
    ).toContain('navigation failed')
  })
  it('A123 never starts the next file after sign-out during a batch', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const upload: Deferred<MedaskDoctorsApiConversationDocument> =
      createDeferred<MedaskDoctorsApiConversationDocument>()
    let uploads: number = 0
    api.conversationDocuments.upload =
      (): Promise<MedaskDoctorsApiConversationDocument> => {
        uploads += 1
        return upload.promise
      }
    replace.mockResolvedValue(undefined)
    const batch: Promise<void> =
      useNewConversationUploadCoordinator().coordinateUploads({
        files: [new File(['a'], 'first.pdf'), new File(['b'], 'second.pdf')],
        attachToComposer: true,
      })
    await flushPromises()
    store.resetForSignOut()
    upload.resolve(uploaded('old'))
    await batch
    expect(uploads).toBe(1)
    expect(store.conversationDocuments).toEqual([])
    expect(store.pendingAttachmentIds).toEqual([])
    expect(store.uploadHandoff).toBe(null)
    expect(useMedaskDoctorsUiStore().toastQueue).toEqual([])
  })
  it('A124 hands off and navigates nothing on sign-out during sidebar refresh after creation', async (): Promise<void> => {
    const api: ReturnType<typeof createChatApi> = createChatApi()
    const { store }: ReturnType<typeof createChatTestStore> =
      createChatTestStore({ api })
    const list: Deferred<[]> = createDeferred<[]>()
    api.conversations.list = (): Promise<[]> => list.promise
    const batch: Promise<void> =
      useNewConversationUploadCoordinator().coordinateUploads({
        files: [new File(['a'], 'first.pdf')],
        attachToComposer: true,
      })
    await flushPromises()
    store.resetForSignOut()
    list.resolve([])
    await batch
    expect(replace).not.toHaveBeenCalled()
    expect(store.uploadHandoff).toBe(null)
    expect(store.conversationDocuments).toEqual([])
    expect(useMedaskDoctorsUiStore().toastQueue).toEqual([])
  })
})
