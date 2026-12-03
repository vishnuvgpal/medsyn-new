import { afterEach, describe, expect, it, vi } from 'vitest'

describe('medaskDoctorsFlags', (): void => {
  afterEach((): void => {
    vi.resetModules()
    vi.unstubAllEnvs()
  })

  it('defaults MedAsk doctors to enabled', async (): Promise<void> => {
    const module = await import('@/lib/medaskDoctorsFlags')
    expect(module.MEDASK_DOCTORS_ENABLED).toBe(true)
    expect(module.MEDASK_DOCTORS_FLAGS.directSubscription).toBe(false)
  })

  it('parses explicit true flags', async (): Promise<void> => {
    vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLE_SETTINGS', 'true')
    vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLE_PATIENTS', 'true')

    const module = await import('@/lib/medaskDoctorsFlags')
    expect(module.MEDASK_DOCTORS_FLAGS.settings).toBe(true)
    expect(module.MEDASK_DOCTORS_FLAGS.patientManagement).toBe(true)
  })

  it('fails closed on unknown env values', async (): Promise<void> => {
    vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLED', 'banana')
    vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLE_DIRECT_SUBSCRIPTION', 'definitely')

    const module = await import('@/lib/medaskDoctorsFlags')
    expect(module.MEDASK_DOCTORS_ENABLED).toBe(false)
    expect(module.MEDASK_DOCTORS_FLAGS.directSubscription).toBe(false)
  })
})
