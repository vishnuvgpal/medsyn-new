import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    // Pin feature flags for the suite. Vite loads .env.local into tests, so
    // without this a developer who switches a flag on locally silently
    // changes what the suite asserts. A spec that needs a flag on mocks
    // '@/lib/medaskDoctorsFlags' itself.
    env: {
      VITE_MEDASK_DOCTORS_ENABLE_TAKEAWAY: 'false',
    },
  },
})
