import { onMounted, onUnmounted } from 'vue'
import { isReloadShortcut } from '@/lib/reloadShortcut'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

/** Inject the page reload action; production keeps the browser implementation. */
export interface ReloadConfirmationOptions {
  readonly reloadPage?: () => void
}
interface AnswersInProgressOptions {
  readonly awaitingAnswerConversationCount: number
}
/** Describe the live-answer count captured when the dialog opens. */
function describeAnswersInProgress(options: AnswersInProgressOptions): string {
  const count: number = options.awaitingAnswerConversationCount
  return count === 1 ? '1 answer is' : `${count} answers are`
}
/** Ask before a keyboard reload while any conversation awaits an answer.
 * Called once by DoctorsRouteGate; owns and removes its capturing window listener.
 * Never cancels a turn and never installs a native unload prompt.
 * @param options - Optional page reload action for the host.
 */
export function useReloadConfirmation(
  options: ReloadConfirmationOptions = {},
): void {
  const chatStore: ReturnType<typeof useMedaskDoctorsChatStore> =
    useMedaskDoctorsChatStore()
  const uiStore: ReturnType<typeof useMedaskDoctorsUiStore> =
    useMedaskDoctorsUiStore()
  const reloadPage: () => void =
    options.reloadPage ?? ((): void => window.location.reload())

  /** Cancel only live-answer reload shortcuts; preserve any already-open dialog. */
  function handleKeydown(keyboardEvent: KeyboardEvent): void {
    if (!isReloadShortcut({ keyboardEvent })) return
    if (chatStore.awaitingAnswerConversationCount === 0) return
    keyboardEvent.preventDefault()
    if (uiStore.confirmDialog !== null) return
    openReloadConfirmDialog()
  }
  /** Reuse the app's danger modal with a snapshot of the live-answer count. */
  function openReloadConfirmDialog(): void {
    const answersInProgress: string = describeAnswersInProgress({
      awaitingAnswerConversationCount:
        chatStore.awaitingAnswerConversationCount,
    })
    uiStore.openConfirmDialog({
      title: 'Reload and stop answers in progress?',
      body:
        `${answersInProgress} still being written. If you reload this page now, they stop, ` +
        'and only the text written so far is kept.',
      confirm_label: 'Reload and stop answers',
      cancel_label: 'Keep answering',
      danger: true,
      on_confirm: reloadPage,
    })
  }
  onMounted((): void => {
    window.addEventListener('keydown', handleKeydown, { capture: true })
  })
  onUnmounted((): void => {
    window.removeEventListener('keydown', handleKeydown, { capture: true })
  })
}
