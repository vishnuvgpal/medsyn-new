/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MEDASK_DOCTORS_ENABLED?: string
  readonly VITE_MEDASK_API_BASE_URL?: string
  readonly VITE_MEDASK_DOCTORS_ENABLE_DIRECT_SUBSCRIPTION?: string
  readonly VITE_MEDASK_DOCTORS_ENABLE_TAKEAWAY?: string
  readonly VITE_MEDASK_DOCTORS_ENABLE_SUMMARISE?: string
  readonly VITE_MEDASK_DOCTORS_ENABLE_PATIENTS?: string
  readonly VITE_MEDASK_DOCTORS_ENABLE_SETTINGS?: string
  readonly VITE_MEDASK_DOCTORS_ENABLE_VOICE_INPUT?: string
  readonly VITE_MEDASK_DOCTORS_ENABLE_ATTACHMENTS?: string
  readonly VITE_MEDASK_GOOGLE_CLIENT_ID?: string
  /** Review only: answers server calls with sample data and adds the /states page. */
  readonly VITE_MEDASK_DOCTORS_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}
