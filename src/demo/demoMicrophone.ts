// Sample-data mode never listens to a real microphone. It swaps in a stand-in
// for the browser's microphone permission and recorder, so the recording
// screens can be seen on any machine.
import { activeScenario } from '@/demo/demoState'
import { useMedaskDoctorsTranscribeStore } from '@/stores/medaskDoctorsTranscribe'

/** Text that "arrives" second by second while a sample recording runs. */
const LIVE_TEXT: readonly string[] = [
  'Patient reports breathlessness on climbing two flights,',
  ' worse over the last three weeks.',
  ' No orthopnoea. Ankle swelling in the evenings.',
  ' Blood pressure today one forty eight over ninety two.',
  ' Home readings averaging one forty four over eighty eight.',
  ' Currently on telmisartan forty, metformin one gram twice daily.',
  ' Plan: add empagliflozin ten milligrams once daily,',
  ' recheck renal panel in two weeks.',
]

class DemoMediaRecorder {
  state: 'inactive' | 'recording' | 'paused' = 'inactive'
  mimeType: string = 'audio/webm'
  ondataavailable: ((event: BlobEvent) => void) | null = null
  onstop: (() => void) | null = null
  private ticker: number | null = null
  private heard: number = 0

  start(): void {
    this.state = 'recording'
    // The real build shows text here only if the server sends it while listening.
    useMedaskDoctorsTranscribeStore().liveText = LIVE_TEXT.slice(0, 2).join('')
    this.heard = 2
    this.ticker = window.setInterval((): void => {
      if (this.state !== 'recording' || this.heard >= LIVE_TEXT.length) return
      this.heard += 1
      useMedaskDoctorsTranscribeStore().liveText = LIVE_TEXT.slice(0, this.heard).join('')
    }, 1000)
  }

  pause(): void {
    this.state = 'paused'
  }

  resume(): void {
    this.state = 'recording'
  }

  stop(): void {
    this.state = 'inactive'
    if (this.ticker !== null) window.clearInterval(this.ticker)
    this.ondataavailable?.({ data: new Blob(['sample audio'], { type: this.mimeType }) } as BlobEvent)
    this.onstop?.()
  }
}

export function installDemoMicrophone(): void {
  const mediaDevices = {
    getUserMedia: async (): Promise<MediaStream> => {
      if (activeScenario()?.flags?.includes('mic-denied')) {
        throw new DOMException('Permission denied', 'NotAllowedError')
      }
      return new MediaStream()
    },
  }
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: mediaDevices })
  ;(window as unknown as { MediaRecorder: unknown }).MediaRecorder = DemoMediaRecorder
}
