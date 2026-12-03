// Stand-ins for a stored report file. The real server returns the PDF or the
// image itself; the sample server returns a page that looks like one, so the
// report viewer has something to show.
import { demoReportKind } from '@/demo/demoPatientBackend'
import { activeScenario } from '@/demo/demoState'

const ROWS: readonly (readonly [string, string, string])[] = [
  ['eGFR', '52 mL/min/1.73m²', '> 90'],
  ['Creatinine', '1.38 mg/dL', '0.7 to 1.3'],
  ['Potassium', '4.9 mmol/L', '3.5 to 5.1'],
  ['HbA1c', '7.8 %', '< 7.0'],
  ['Urine ACR', '48 mg/mmol', '< 3'],
]

function samplePage(title: string): string {
  const heading: string = title.replace(/[_-]/g, ' ').replace(/\.\w+$/, '')
  const rows: string = ROWS.map(
    (row: readonly [string, string, string]): string =>
      `<tr><td class="name">${row[0]}</td><td>${row[1]}</td><td class="ref">${row[2]}</td></tr>`,
  ).join('')
  const lines: string = [100, 94, 98, 62].map((width: number): string => `<div class="line" style="width:${width}%"></div>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:48px;font-family:Inter,system-ui,sans-serif;color:#1f2937;background:#fff}
    .page{font-size:12px;font-weight:600;color:#6b7280}
    h2{margin:12px 0 4px;font-size:18px;font-weight:600}
    p{margin:0;font-size:14px;color:#6b7280}
    table{width:100%;margin-top:24px;border:1px solid #e5e7eb;border-radius:8px;border-collapse:separate;border-spacing:0;font-size:14px;text-align:left}
    th{padding:8px 12px;background:#f9fafb;font-size:12px;font-weight:600;color:#6b7280}
    td{padding:8px 12px;border-top:1px solid #f3f4f6;white-space:nowrap}
    .name{font-weight:500;color:#111827}.ref{color:#6b7280}
    .line{height:10px;margin-top:8px;border-radius:4px;background:#f3f4f6}.lines{margin-top:24px}
  </style></head><body>
    <div class="page">Page 1 of 3</div><h2>${heading}</h2><p>Sample report page</p>
    <table><thead><tr><th>Test</th><th>Result</th><th>Reference</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="lines">${lines}</div>
  </body></html>`
}

const SAMPLE_IMAGE: string =
  '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540">' +
  '<rect width="720" height="540" fill="#111827"/>' +
  '<text x="360" y="276" fill="#9ca3af" font-family="Inter,system-ui,sans-serif" font-size="14" text-anchor="middle">Image preview</text></svg>'

/** Answer GET /patients/<id>/reports/<report>/file. */
export async function demoReportFile(params: { patientId: string; reportId: string }): Promise<Response> {
  const flags: string[] = activeScenario()?.flags ?? []
  if (flags.includes('report-file-slow')) {
    return new Promise<Response>((): void => undefined)
  }
  await new Promise<void>((resolve: () => void): void => {
    window.setTimeout(resolve, 500)
  })
  if (flags.includes('report-file-fail')) {
    return new Response('', { status: 500 })
  }
  const report = demoReportKind(params)
  if (!report) {
    return new Response('', { status: 404 })
  }
  if (report.kind === 'image') {
    return new Response(SAMPLE_IMAGE, { status: 200, headers: { 'Content-Type': 'image/svg+xml' } })
  }
  return new Response(samplePage(report.title), { status: 200, headers: { 'Content-Type': 'text/html' } })
}
