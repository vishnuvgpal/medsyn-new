import { afterEach, describe, expect, it, vi } from 'vitest'

describe('MedAsk doctors route registration', (): void => {
  afterEach((): void => {
    vi.resetModules()
    vi.unstubAllEnvs()
  })

  it('registers the base doctors routes when enabled', async (): Promise<void> => {
    vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLED', 'true')

    const { default: router } = await import('@/router/index')
    const paths: string[] = router.getRoutes().map((route): string => route.path)

    expect(paths).toContain('/')
    expect(paths).toContain('/forgot-password')
    expect(paths).toContain('/reset-password/:token')
    expect(paths).toContain('/profile')
    expect(paths).toContain('/coupon')
    expect(paths).toContain('/welcome')
    expect(paths).toContain('/chat')
    expect(paths).toContain('/chat/:conversation_id')
    expect(paths).toContain('/settings')
  })

  it('registers reset-password as an unauthenticated route', async (): Promise<void> => {
    const { default: router } = await import('@/router/index')
    const route = router.getRoutes().find((candidate): boolean => candidate.path === '/reset-password/:token')

    expect(route?.meta.unauthOnly).toBe(true)
  })

  it('omits unfinished post-MVP routes while keeping FR-19 settings enabled', async (): Promise<void> => {
    vi.stubEnv('VITE_MEDASK_DOCTORS_ENABLED', 'true')

    const { default: router } = await import('@/router/index')
    const paths: string[] = router.getRoutes().map((route): string => route.path)

    expect(paths).not.toContain('/plan')
    expect(paths).not.toContain('/payment')
    expect(paths).not.toContain('/patients')
    expect(paths).toContain('/settings')
  })

  it('registers the static legal pages as public routes', async (): Promise<void> => {
    const { default: router } = await import('@/router/index')
    const legalPaths: string[] = ['/terms-and-conditions', '/privacy-policy']

    for (const path of legalPaths) {
      const route = router.getRoutes().find((candidate): boolean => candidate.path === path)
      expect(route).toBeDefined()
      expect(route?.meta.requiresDoctorSession).toBeUndefined()
      expect(route?.meta.unauthOnly).toBeUndefined()
    }
  })

  it('registers a catch-all route back to sign-in', async (): Promise<void> => {
    const { default: router } = await import('@/router/index')
    const paths: string[] = router.getRoutes().map((route): string => route.path)

    expect(paths).toContain('/:catchAll(.*)*')
  })
})
