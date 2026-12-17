// Sample answers for the summary plugin, in the shape the real plugin returns:
// a generation starts as "pending" and settles to "ready" or "failed".
import { activeScenario } from '@/demo/demoState'
import type { DoctorsClinicalSummary } from '@/types/medaskDoctors'

/** How long the sample generation stays pending before it settles. */
const WRITING_MS: number = 5200

const startedAt: Map<string, number> = new Map<string, number>()

function base(conversationId: string): DoctorsClinicalSummary {
  const started: number = startedAt.get(conversationId) ?? Date.now()
  return {
    id: `summary-${conversationId}`,
    conversation_id: conversationId,
    status: 'pending',
    sections: null,
    also_discussed: null,
    failure_reason: null,
    topic_count: 0,
    exchange_count: 0,
    review_points: [],
    started_at: new Date(started).toISOString(),
    completed_at: null,
    created_at: new Date(started).toISOString(),
  }
}

function ready(conversationId: string): DoctorsClinicalSummary {
  return {
    ...base(conversationId),
    status: 'ready',
    topic_count: 2,
    exchange_count: 3,
    completed_at: new Date().toISOString(),
    sections: [
      {
        topic_id: 'topic-1',
        title: 'Stroke prevention in atrial fibrillation',
        body:
          'Anticoagulation is decided by stroke risk, not by the rhythm. Score every patient with CHA₂DS₂-VASc and anticoagulate at 2 or above in men and 3 or above in women. A direct oral anticoagulant is preferred over warfarin, except with a mechanical valve or moderate to severe mitral stenosis.',
        safety: [
          'Aspirin is not an alternative to anticoagulation for stroke prevention.',
          'Check renal function before choosing the dose, and again at least once a year.',
        ],
      },
      {
        topic_id: 'topic-2',
        title: 'Rhythm control and ablation',
        body:
          'Early rhythm control within twelve months of diagnosis lowers cardiovascular death and stroke compared with rate control alone. Catheter ablation is first line in selected younger patients with paroxysmal atrial fibrillation, and in heart failure with reduced ejection fraction.',
        safety: ['Continue anticoagulation after a successful ablation, guided by stroke risk.'],
      },
    ],
    also_discussed: 'Rate control targets were mentioned briefly.',
    review_points: [
      { topic_name: 'Stroke prevention in atrial fibrillation', text: 'To check: the dose reduction criteria for apixaban were not stated in the conversation.' },
      { topic_name: 'Rhythm control and ablation', text: 'Missed covering: which antiarrhythmic to use when ablation is declined.' },
      { topic_name: null, text: 'To check: no patient details were given, so nothing here is specific to one patient.' },
    ],
  }
}

function failed(conversationId: string): DoctorsClinicalSummary {
  return {
    ...base(conversationId),
    status: 'failed',
    failure_reason: 'The summary could not be written. Nothing was charged.',
    completed_at: new Date().toISOString(),
  }
}

/** POST: start a generation, or join the one already running. */
export function startDemoSummary(conversationId: string): DoctorsClinicalSummary {
  startedAt.set(conversationId, Date.now())
  return base(conversationId)
}

/**
 * GET: the conversation's current generation, or null when none exists yet.
 * Scenario flags: 'summary-ready' has one already written, 'summary-writing'
 * never settles, 'summary-failed' settles to failed.
 */
export function readDemoSummary(conversationId: string): DoctorsClinicalSummary | null {
  const flags: string[] = activeScenario()?.flags ?? []
  if (flags.includes('summary-ready') && !startedAt.has(conversationId)) {
    return ready(conversationId)
  }
  const started: number | undefined = startedAt.get(conversationId)
  if (started === undefined) {
    return null
  }
  if (flags.includes('summary-writing') || Date.now() - started < WRITING_MS) {
    return base(conversationId)
  }
  return flags.includes('summary-failed') ? failed(conversationId) : ready(conversationId)
}

/** A one-page stand-in for the PDF the real plugin renders. */
export function demoSummaryPdf(): Response {
  const text: string = 'MedSyn sample summary. The live app downloads the real PDF here.'
  const stream: string = `BT /F1 12 Tf 60 760 Td (${text}) Tj ET`
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let pdf: string = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body: string, index: number): void => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref: number = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.forEach((offset: number): void => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Response(new Blob([pdf], { type: 'application/pdf' }), {
    status: 200,
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="clinical-summary.pdf"' },
  })
}
