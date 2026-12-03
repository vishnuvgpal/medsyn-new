import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { defineStore } from 'pinia'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { todayForDateInput } from '@/lib/doctorsPatientForm'
import { useMedaskDoctorsPatientsStore } from '@/stores/medaskDoctorsPatients'
import { DOCTORS_TRANSCRIBE_MAX_MINUTES } from '@/types/medaskDoctorsPatients'
import type { DoctorsTranscribePhase, DoctorsTranscribeSource } from '@/types/medaskDoctorsPatients'

/**
 * One consultation recorder for the whole app. It is started from a patient's
 * page or from the visit notes, and keeps running while the doctor moves
 * around the app. Nothing is saved until the doctor has read the text and
 * chosen "Save as visit note".
 */
export const useMedaskDoctorsTranscribeStore = defineStore('medaskDoctorsTranscribe', () => {
  const phase: Ref<DoctorsTranscribePhase> = ref<DoctorsTranscribePhase>('idle')
  const source: Ref<DoctorsTranscribeSource | null> = ref<DoctorsTranscribeSource | null>(null)
  const patientId: Ref<string> = ref<string>('')
  /** Shown under the title, for example the patient's name. */
  const label: Ref<string> = ref<string>('')
  const isMinimised: Ref<boolean> = ref<boolean>(false)
  const isConfirmingDiscard: Ref<boolean> = ref<boolean>(false)
  const seconds: Ref<number> = ref<number>(0)
  /** Text heard so far. Stays empty unless the server sends text while recording. */
  const liveText: Ref<string> = ref<string>('')
  /** The finished text, which the doctor can correct before saving. */
  const text: Ref<string> = ref<string>('')
  const isSaving: Ref<boolean> = ref<boolean>(false)

  // Browser objects are kept outside the reactive state.
  let stream: MediaStream | null = null
  let recorder: MediaRecorder | null = null
  let audioParts: Blob[] = []
  let audio: Blob | null = null
  let timer: number | null = null
  let wasRecordingBeforeDiscard: boolean = false

  /** True while audio is being captured or held on pause. Start buttons are off meanwhile. */
  const isActive: ComputedRef<boolean> = computed<boolean>(
    (): boolean => phase.value === 'recording' || phase.value === 'paused',
  )
  const isBusy: ComputedRef<boolean> = computed<boolean>((): boolean => phase.value !== 'idle')

  function startTimer(): void {
    stopTimer()
    timer = window.setInterval((): void => {
      seconds.value += 1
      if (seconds.value >= DOCTORS_TRANSCRIBE_MAX_MINUTES * 60) {
        void stop()
      }
    }, 1000)
  }

  function stopTimer(): void {
    if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  function releaseMicrophone(): void {
    stream?.getTracks().forEach((track: MediaStreamTrack): void => track.stop())
    stream = null
    recorder = null
  }

  function clear(): void {
    stopTimer()
    releaseMicrophone()
    audioParts = []
    audio = null
    phase.value = 'idle'
    source.value = null
    patientId.value = ''
    label.value = ''
    isMinimised.value = false
    isConfirmingDiscard.value = false
    seconds.value = 0
    liveText.value = ''
    text.value = ''
  }

  /** Step 1: say why the microphone is needed. The browser's own prompt comes after "Allow and start". */
  function start(params: { patientId: string; source: DoctorsTranscribeSource; label: string }): void {
    if (isBusy.value) {
      return
    }
    clear()
    patientId.value = params.patientId
    source.value = params.source
    label.value = params.label
    phase.value = 'permission'
  }

  /** Step 2: ask the browser for the microphone and begin recording. */
  async function allow(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
      phase.value = 'denied'
      return
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      phase.value = 'denied'
      return
    }
    audioParts = []
    recorder = new MediaRecorder(stream)
    recorder.ondataavailable = (event: BlobEvent): void => {
      if (event.data.size > 0) audioParts.push(event.data)
    }
    recorder.start(1000)
    seconds.value = 0
    phase.value = 'recording'
    startTimer()
  }

  function pause(): void {
    if (phase.value !== 'recording') {
      return
    }
    recorder?.pause()
    stopTimer()
    phase.value = 'paused'
  }

  function resume(): void {
    if (phase.value !== 'paused') {
      return
    }
    recorder?.resume()
    startTimer()
    phase.value = 'recording'
  }

  function minimise(): void {
    isMinimised.value = true
  }

  function expand(): void {
    isMinimised.value = false
  }

  /** End the recording and wait for the last piece of audio. */
  function finishRecording(): Promise<Blob> {
    return new Promise<Blob>((resolve: (blob: Blob) => void): void => {
      const active: MediaRecorder | null = recorder
      if (!active || active.state === 'inactive') {
        resolve(new Blob(audioParts, { type: active?.mimeType || 'audio/webm' }))
        return
      }
      active.onstop = (): void => resolve(new Blob(audioParts, { type: active.mimeType || 'audio/webm' }))
      active.stop()
    })
  }

  async function sendForText(): Promise<void> {
    if (!audio) {
      phase.value = 'failed'
      return
    }
    const forPatient: string = patientId.value
    phase.value = 'processing'
    try {
      const result: { text: string } = await medaskDoctorsApiClient.patients.transcribe({
        patientId: forPatient,
        audio,
      })
      // The doctor may have discarded the recording while it was being read.
      if (phase.value !== 'processing' || patientId.value !== forPatient) {
        return
      }
      text.value = result.text
      phase.value = 'review'
    } catch {
      if (phase.value === 'processing') phase.value = 'failed'
    }
  }

  /** Step 3: stop recording and turn the audio into text. */
  async function stop(): Promise<void> {
    if (!isActive.value) {
      return
    }
    stopTimer()
    isMinimised.value = false
    phase.value = 'processing'
    audio = await finishRecording()
    releaseMicrophone()
    await sendForText()
  }

  /** After a failure the audio is still held, so it can be sent again. */
  async function retry(): Promise<void> {
    if (phase.value !== 'failed') {
      return
    }
    await sendForText()
  }

  function askDiscard(): void {
    wasRecordingBeforeDiscard = phase.value === 'recording'
    if (wasRecordingBeforeDiscard) {
      recorder?.pause()
      stopTimer()
    }
    isConfirmingDiscard.value = true
  }

  function keep(): void {
    isConfirmingDiscard.value = false
    if (wasRecordingBeforeDiscard && phase.value === 'recording') {
      recorder?.resume()
      startTimer()
    }
  }

  /** Throw the recording and its text away. Used by "Not now", "Close" and the discard confirmation. */
  function discard(): void {
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    clear()
  }

  /** Step 4: save the checked text as a visit note for the patient, dated today. */
  async function saveAsVisitNote(): Promise<boolean> {
    const notes: string = text.value.trim()
    if (phase.value !== 'review' || notes === '') {
      return false
    }
    isSaving.value = true
    try {
      await useMedaskDoctorsPatientsStore().saveVisit({
        patientId: patientId.value,
        form: { date: todayForDateInput(), notes, plan: '' },
      })
      clear()
      return true
    } catch {
      return false
    } finally {
      isSaving.value = false
    }
  }

  return {
    phase,
    source,
    patientId,
    label,
    isMinimised,
    isConfirmingDiscard,
    seconds,
    liveText,
    text,
    isSaving,
    isActive,
    isBusy,
    start,
    allow,
    pause,
    resume,
    minimise,
    expand,
    stop,
    retry,
    askDiscard,
    keep,
    discard,
    saveAsVisitNote,
  }
})
