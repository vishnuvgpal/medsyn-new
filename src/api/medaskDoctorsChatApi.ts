import type { InjectionKey } from 'vue'
import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'

/** HTTP operations consumed by the chat store; production uses the existing client.
 * Tests inject a structural recording adapter before constructing the real Pinia store.
 * The HTTP signatures are retained here to avoid a second serialization owner.
 */
export interface MedaskDoctorsChatApi {
  readonly conversations: typeof medaskDoctorsApiClient.conversations
  readonly conversationDocuments: typeof medaskDoctorsApiClient.conversationDocuments
  readonly doctorsMe: typeof medaskDoctorsApiClient.doctorsMe
  readonly chat: typeof medaskDoctorsApiClient.chat
}
/** App-scoped constructor dependency, never a mutable module-global test override. */
export const medaskDoctorsChatApiKey: InjectionKey<MedaskDoctorsChatApi> =
  Symbol('MedaskDoctorsChatApi')
