import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { medaskDoctorsApiClient } from '@/api/medaskDoctorsApiClient'
import { useMedaskDoctorsTranscribeStore } from '@/stores/medaskDoctorsTranscribe'
import { DOCTORS_TRANSCRIBE_MAX_MINUTES } from '@/types/medaskDoctorsPatients'

/** A recorder that behaves like the browser's, without a microphone. */
class FakeRecorder {
  static instances: FakeRecorder[] = []
  state: 'inactive' | 'recording' | 'paused' = 'inactive'
  mimeType: string = 'audio/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null

  constructor() {
    FakeRecorder.instances.push(this)
  }

  start(): void {
    this.state = 'recording'
  }

  pause(): void {
    this.state = 'paused'
  }

  resume(): void {
    this.state = 'recording'
  }

  stop(): void {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['audio']) })
    this.onstop?.()
  }
}

function allowMicrophone(): { stopTrack: ReturnType<typeof vi.fn> } {
  const stopTrack = vi.fn()
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  vi.stubGlobal('navigator', {
    ...navigator,
    mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] }) },
  })
  return { stopTrack }
}

async function startRecording(): Promise<ReturnType<typeof useMedaskDoctorsTranscribeStore>> {
  const store = useMedaskDoctorsTranscribeStore()
  store.start({ patientId: 'patient-1', source: 'patient', label: 'Ravi Kumar' })
  await store.allow()
  return store
}

describe('useMedaskDoctorsTranscribeStore', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
    FakeRecorder.instances = []
    vi.useFakeTimers()
  })

  afterEach((): void => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('explains the microphone first, and does not record until the doctor agrees', (): void => {
    allowMicrophone()
    const store = useMedaskDoctorsTranscribeStore()

    store.start({ patientId: 'patient-1', source: 'patient', label: 'Ravi Kumar' })
    expect(store.phase).toBe('permission')
    expect(store.isActive).toBe(false)
    expect(store.isBusy).toBe(true)
    expect(FakeRecorder.instances).toHaveLength(0)

    store.discard()
    expect(store.phase).toBe('idle')
  })

  it('shows "blocked" when the browser refuses the microphone', async (): Promise<void> => {
    vi.stubGlobal('MediaRecorder', FakeRecorder)
    vi.stubGlobal('navigator', {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('denied', 'NotAllowedError')) },
    })
    const store = useMedaskDoctorsTranscribeStore()
    store.start({ patientId: 'patient-1', source: 'patient', label: 'Ravi Kumar' })

    await store.allow()
    expect(store.phase).toBe('denied')
  })

  it('counts recorded time, and stops the count while paused', async (): Promise<void> => {
    allowMicrophone()
    const store = await startRecording()
    expect(store.phase).toBe('recording')

    vi.advanceTimersByTime(3000)
    expect(store.seconds).toBe(3)

    store.pause()
    vi.advanceTimersByTime(5000)
    expect(store.phase).toBe('paused')
    expect(store.seconds).toBe(3)
    expect(FakeRecorder.instances[0]?.state).toBe('paused')

    store.resume()
    vi.advanceTimersByTime(1000)
    expect(store.seconds).toBe(4)
  })

  it('turns the recording into text for review, then saves it as a visit note dated today', async (): Promise<void> => {
    const { stopTrack } = allowMicrophone()
    vi.spyOn(medaskDoctorsApiClient.patients, 'transcribe').mockResolvedValue({ text: 'BP 148 over 92.' })
    const saveVisit = vi.spyOn(medaskDoctorsApiClient.patients, 'saveVisit').mockResolvedValue({
      id: 'visit-1',
      date: '2026-12-03',
      dateLabel: 'Dec 3, 2026',
      relativeLabel: 'Just now',
      notes: 'BP 148 over 92. Corrected.',
      plan: null,
      attachments: [],
    })
    const store = await startRecording()

    await store.stop()
    expect(stopTrack).toHaveBeenCalled()
    expect(store.phase).toBe('review')
    expect(store.text).toBe('BP 148 over 92.')
    expect(saveVisit).not.toHaveBeenCalled()

    store.text = 'BP 148 over 92. Corrected.'
    expect(await store.saveAsVisitNote()).toBe(true)
    expect(saveVisit.mock.calls[0]?.[0]).toMatchObject({
      patientId: 'patient-1',
      body: { notes: 'BP 148 over 92. Corrected.', plan: '' },
    })
    expect(store.phase).toBe('idle')
  })

  it('keeps the audio after a failure so Try again can send it once more', async (): Promise<void> => {
    allowMicrophone()
    const transcribe = vi
      .spyOn(medaskDoctorsApiClient.patients, 'transcribe')
      .mockRejectedValueOnce(new Error('upstream'))
      .mockResolvedValueOnce({ text: 'Second attempt' })
    const store = await startRecording()

    await store.stop()
    expect(store.phase).toBe('failed')

    await store.retry()
    expect(transcribe).toHaveBeenCalledTimes(2)
    expect(transcribe.mock.calls[1]?.[0].audio).toBe(transcribe.mock.calls[0]?.[0].audio)
    expect(store.phase).toBe('review')
  })

  it('asks before discarding, holds the recording meanwhile, and carries on if the doctor keeps it', async (): Promise<void> => {
    allowMicrophone()
    const store = await startRecording()
    vi.advanceTimersByTime(2000)

    store.askDiscard()
    expect(store.isConfirmingDiscard).toBe(true)
    vi.advanceTimersByTime(4000)
    expect(store.seconds).toBe(2)

    store.keep()
    vi.advanceTimersByTime(1000)
    expect(store.isConfirmingDiscard).toBe(false)
    expect(store.seconds).toBe(3)

    store.askDiscard()
    store.discard()
    expect(store.phase).toBe('idle')
    expect(store.seconds).toBe(0)
    expect(store.text).toBe('')
  })

  it('stops by itself at the longest allowed recording', async (): Promise<void> => {
    allowMicrophone()
    const transcribe = vi.spyOn(medaskDoctorsApiClient.patients, 'transcribe').mockResolvedValue({ text: 'Long consultation' })
    const store = await startRecording()

    await vi.advanceTimersByTimeAsync(DOCTORS_TRANSCRIBE_MAX_MINUTES * 60 * 1000)
    expect(transcribe).toHaveBeenCalledTimes(1)
    expect(store.phase).toBe('review')
  })

  it('does not start a second recording while one is under way', async (): Promise<void> => {
    allowMicrophone()
    const store = await startRecording()

    store.start({ patientId: 'patient-2', source: 'visit-note', label: 'Someone else' })
    expect(store.patientId).toBe('patient-1')
    expect(store.phase).toBe('recording')
  })
})
