import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'

// The MedAsk doctors backend listens on :8002 in local development
// (medask cfg PORT default + launch_medask_doctors_backend.sh + the VSCode
// launch config). The Swarm service `medask_api` uses :8000, but that is the
// container port, not the local dev port. Override with MEDASK_PROXY_TARGET.
const medaskProxyTarget: string = process.env.MEDASK_PROXY_TARGET ?? 'http://localhost:8002'

export default defineConfig({
  plugins: [
    vue(),
    // Redirect bare localhost:5174/ to localhost:5174/mda/ so developers
    // don't hit a 404 when opening the dev server root.
    // configureServer is a plugin hook and must live here, not inside server:{}.
    {
      name: 'medask-root-redirect',
      configureServer(server) {
        server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void): void => {
          if (req.url === '/') {
            res.writeHead(302, { Location: '/mda/' })
            res.end()
            return
          }
          next()
        })
      },
    },
  ],
  // Production serves the app under /mda/. A preview site can set MEDSYN_BASE, for example /medsyn-new/.
  base: process.env.MEDSYN_BASE ?? '/mda/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5174,
    proxy: {
      // Match /md/ (API) but NOT /mda/ (SPA base). The plain '/md' prefix
      // would catch /mda/* requests and proxy them to the backend.
      '^/md/': {
        target: medaskProxyTarget,
        changeOrigin: true,
      },
    },
  },
})
