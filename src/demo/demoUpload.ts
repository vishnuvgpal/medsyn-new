// Uploads go through XMLHttpRequest (for the progress bar), so the sample
// server needs its own stand-in for that too.
import { receiveDemoReport } from '@/demo/demoPatientBackend'
import { activeScenario } from '@/demo/demoState'

const API_ROOT: string = '/md/api/v1'
let uploadCount: number = 0

/** Files uploaded in this visit, by conversation, so a later reload of the list still has them. */
export const DEMO_UPLOADED_DOCUMENTS: Map<string, Record<string, unknown>[]> = new Map()

export function installDemoUploads(): void {
  const RealXhr: typeof XMLHttpRequest = window.XMLHttpRequest

  class DemoXhr extends RealXhr {
    private demoUrl: string | null = null
    private demoStatus: number = 0
    private demoResponse: string = ''

    override open(method: string, url: string | URL, ...rest: unknown[]): void {
      const href: string = typeof url === 'string' ? url : url.href
      this.demoUrl = href.includes(API_ROOT) ? href : null
      if (this.demoUrl === null) {
        ;(super.open as (...args: unknown[]) => void)(method, url, ...rest)
      }
    }

    override setRequestHeader(name: string, value: string): void {
      if (this.demoUrl === null) super.setRequestHeader(name, value)
    }

    override get status(): number {
      return this.demoUrl === null ? super.status : this.demoStatus
    }

    override get responseText(): string {
      return this.demoUrl === null ? super.responseText : this.demoResponse
    }

    override send(body?: Document | XMLHttpRequestBodyInit | null): void {
      if (this.demoUrl === null) {
        super.send(body)
        return
      }
      const file: File | null = body instanceof FormData ? (body.get('file') as File | null) : null
      const flags: string[] = activeScenario()?.flags ?? []
      // A patient's report goes to /patients/<id>/reports; a chat file to /conversations/<id>/documents.
      const patientId: string = this.demoUrl.split('/patients/')[1]?.split('/')[0] ?? ''
      const conversationId: string = this.demoUrl.split('/conversations/')[1]?.split('/')[0] ?? ''
      uploadCount += 1
      const thisUpload: number = uploadCount
      // 'upload-stall-1' holds the first upload part-way; 'upload-fail-2' fails the second.
      const stalls: boolean = flags.includes('upload-stall') || flags.includes(`upload-stall-${thisUpload}`)
      const fails: boolean = flags.includes('upload-fail') || flags.includes(`upload-fail-${thisUpload}`)
      const scanTooLong: boolean = flags.includes('upload-scan-limit')
      let percent: number = 0

      const tick = (): void => {
        percent += 23
        const shown: number = Math.min(percent, stalls ? 46 : 100)
        this.upload.dispatchEvent(new ProgressEvent('progress', { lengthComputable: true, loaded: shown, total: 100 }))
        if (stalls && percent >= 46) return
        if (percent < 100) {
          window.setTimeout(tick, 220)
          return
        }
        if (fails || scanTooLong) {
          this.demoStatus = 400
          this.demoResponse = JSON.stringify({
            data: null,
            errors: {
              code: scanTooLong ? 'scanned_pdf_too_large' : 'upload_failed',
              msg: [scanTooLong ? 'The scanned PDF exceeds the supported page or image-size limit' : 'Upload failed'],
            },
          })
        } else if (patientId !== '') {
          this.demoStatus = 201
          this.demoResponse = JSON.stringify({
            data: receiveDemoReport({ patientId, fileName: file?.name ?? 'report.pdf', fileSize: file?.size ?? 0 }),
            errors: null,
          })
        } else {
          const name: string = file?.name ?? 'document.pdf'
          const now: string = new Date().toISOString()
          const uploaded: Record<string, unknown> = {
            id: `doc-upload-${thisUpload}`,
            conversation_id: conversationId,
            document_name: name,
            document_type: name.split('.').pop()?.toLowerCase() ?? 'pdf',
            document_size_in_mb: Math.round(((file?.size ?? 0) / (1024 * 1024)) * 100) / 100,
            document_size_in_bytes: file?.size ?? 0,
            created_at: now,
            updated_at: now,
          }
          DEMO_UPLOADED_DOCUMENTS.set(conversationId, [...(DEMO_UPLOADED_DOCUMENTS.get(conversationId) ?? []), uploaded])
          this.demoStatus = 201
          this.demoResponse = JSON.stringify({ data: uploaded, errors: null })
        }
        this.dispatchEvent(new ProgressEvent('load'))
        this.onload?.(new ProgressEvent('load'))
      }
      window.setTimeout(tick, 200)
    }
  }

  window.XMLHttpRequest = DemoXhr
}
