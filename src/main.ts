import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from '@/App.vue'
import router from '@/router'

import 'bootstrap/dist/css/bootstrap.min.css'
import '@/assets/css/tokens.css'
import '@/assets/css/main.scss'

async function start(): Promise<void> {
  // Review builds answer server calls with sample data. See src/demo/README.md.
  if (import.meta.env.VITE_MEDASK_DOCTORS_DEMO === 'true') {
    const { installDemo } = await import('@/demo')
    installDemo(router)
  }

  const app = createApp(App)

  app.use(createPinia())
  app.use(router)
  app.mount('#app')
}

void start()
