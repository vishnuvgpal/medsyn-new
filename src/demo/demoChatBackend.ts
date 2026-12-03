// Sample answers for the chat calls: history, one conversation, its messages
// and documents, and the live answer stream.
import { CHATS, NON_MEDICAL_REPLY } from '@/demo/demoChats'
import type { ChatData } from '@/demo/demoChats'
import { PATIENTS } from '@/demo/demoPatients'
import { activeScenario } from '@/demo/demoState'
import { DEMO_UPLOADED_DOCUMENTS } from '@/demo/demoUpload'
import type {
  MedaskDoctorsApiConversation,
  MedaskDoctorsApiConversationDocument,
  MedaskDoctorsApiMessage,
} from '@/types/medaskDoctors'

const DOCTOR_ID: string = 'doctor-demo'
const HOUR_MS: number = 60 * 60 * 1000
const DAY_MS: number = 24 * HOUR_MS

/** How long ago each sample chat was last used, newest first. */
const AGE_MS: number[] = [0.3 * HOUR_MS, 1.7 * HOUR_MS, 3 * HOUR_MS, 5 * DAY_MS, 6 * DAY_MS, 8 * DAY_MS]

// The sample patient chat. The answer never uses the patient's name.
const PATIENT_QUESTION: string =
  "Ravi's HbA1c has jumped from 7.3% to 7.8% in the last 3 months. Should I escalate therapy now, or wait and try lifestyle first given he's been on holiday?"

const PATIENT_ANSWER: string = `
## Key Points

> - **Escalate now:** an HbA1c of 7.8% with CKD stage 3a and hypertension supports adding a second agent without a further trial of lifestyle alone. [T-1]
> - **Choose an SGLT2 inhibitor:** it is recommended in type 2 diabetes with CKD at an eGFR of 20 or above, whatever the HbA1c. [T-2]
> - **Metformin is already at the tolerated dose:** the notes record intolerance above 1 g a day, so there is no room to increase it.
> - **Lifestyle advice runs alongside the new medicine,** not in place of it. [T-1]

## Details

### Why not wait

- The rise from 7.3% to 7.8% over 3 months came on stable treatment.
- With an eGFR of 52 the benefit of an SGLT2 inhibitor is on the kidney and the heart as well as on glucose. [T-2]
- Blood pressure was 148/92 at the last visit. An SGLT2 inhibitor lowers it modestly.

**Table: Starting empagliflozin**

| Step | What to do |
|---|---|
| Dose | 10 mg once daily |
| Kidney function | Can be started at an eGFR of 20 or above |
| Early creatinine rise | Expected in the first 2 to 4 weeks, and reversible |
| Review | Recheck HbA1c in 3 months |

## Safety & Caveats

- Explain sick-day rules: hold empagliflozin during acute illness with poor intake, and before surgery. [T-2]
- Counsel on genital mycotic infection, the most common adverse effect.
- The notes record that the patient lives alone, with earlier concerns about taking medicines. A written plan to take home is worthwhile.

## References

*Textbooks & Guidelines*

- [T-1] ADA Standards of Care in Diabetes 2024, section 9.
- [T-2] KDIGO 2022 Clinical Practice Guideline for Diabetes Management in Chronic Kidney Disease, chapter 4.

## What You Might Want to Ask Next

- What should I monitor in the first month?
- When should finerenone be considered?
`

function conversationId(chat: ChatData): string {
  return `chat-${chat.id}`
}

// Other sample patient chats share one placeholder answer. It says plainly that it is
// sample text, and it carries follow-up questions so a new answer can be watched being written.
const PATIENT_PLACEHOLDER_ANSWER: string = `
## Key Points

> - **Sample answer:** this text stands in for a real answer in the click-through. In the live app it is written from the guidelines and from this patient's record.
> - **What it draws on:** the patient's age, sex, recorded conditions, important notes, visit notes and the reports that have been read.
> - **How it is laid out:** key points first, then the details, the cautions and the references.

## Details

### What a patient answer takes from the record

- The recorded conditions and the important notes.
- The latest visit notes, including saved transcriptions.
- Values from the reports that have been read.

**Table: Parts of an answer**

| Part | What it holds |
|---|---|
| Key points | The recommendation in three or four lines |
| Details | The reasoning, with doses and thresholds where they apply |
| Safety and caveats | What to watch for in this patient |
| References | The guidelines the answer rests on |

## Safety & Caveats

- The answer never uses the patient's name.
- Check every recommendation against the patient in front of you.

## What You Might Want to Ask Next

- What should I monitor over the next three months?
- Are there interactions with the current medicines?
`

function chatFor(id: string): ChatData | undefined {
  return CHATS.find((chat: ChatData): boolean => conversationId(chat) === id) ?? patientChatFor(id)
}

/**
 * A patient chat is an ordinary conversation on the server, so the sample
 * server answers for it through the same calls. Ids look like
 * "pchat-<patient>-<chat>"; "pchat-<patient>-new" is a chat with nothing asked yet.
 */
function patientChatFor(id: string): ChatData | undefined {
  if (!id.startsWith('pchat-')) {
    return undefined
  }
  for (const patient of PATIENTS) {
    const prefix: string = `pchat-${patient.id}-`
    if (!id.startsWith(prefix)) continue
    const key: string = id.slice(prefix.length)
    const chat = patient.chats.find((item): boolean => item.id === key)
    if (!chat) {
      return { id: -1, title: 'New chat', question: '', answerMd: PATIENT_ANSWER, sources: [], usagePct: 12, hidden: true }
    }
    const isSample: boolean = chat.title === 'Review of recent HbA1c trend'
    return {
      id: -1,
      title: chat.title,
      question: isSample ? PATIENT_QUESTION : chat.preview,
      answerMd: isSample
        ? PATIENT_ANSWER
        : PATIENT_PLACEHOLDER_ANSWER,
      sources: [],
      usagePct: 12,
      hidden: true,
    }
  }
  // A chat just started for a patient added in this session.
  return { id: -1, title: 'New chat', question: '', answerMd: PATIENT_ANSWER, sources: [], usagePct: 12, hidden: true }
}

function isEmptyPatientChat(id: string): boolean {
  return id.startsWith('pchat-') && id.endsWith('-new')
}


function patientConversation(id: string): MedaskDoctorsApiConversation | undefined {
  const chat: ChatData | undefined = patientChatFor(id)
  if (!chat || deleted.has(id)) {
    return undefined
  }
  const when: string = new Date(Date.now() - 2 * HOUR_MS).toISOString()
  return {
    id,
    doctor_id: DOCTOR_ID,
    lattice_conversation_id: `lattice-${id}`,
    title: renamed.get(id) ?? chat.title,
    created_at: when,
    updated_at: when,
  }
}

const created: MedaskDoctorsApiConversation[] = []
const deleted: Set<string> = new Set<string>()
const renamed: Map<string, string> = new Map<string, string>()

function toConversation(chat: ChatData, index: number): MedaskDoctorsApiConversation {
  const when: string = new Date(Date.now() - (AGE_MS[index] ?? (10 + index) * DAY_MS)).toISOString()
  return {
    id: conversationId(chat),
    doctor_id: DOCTOR_ID,
    lattice_conversation_id: `lattice-${chat.id}`,
    title: renamed.get(conversationId(chat)) ?? chat.title,
    created_at: when,
    updated_at: when,
  }
}

function listConversations(): MedaskDoctorsApiConversation[] {
  if (activeScenario()?.flags?.includes('history-empty')) {
    return [...created]
  }
  const sample: MedaskDoctorsApiConversation[] = CHATS.filter(
    (chat: ChatData): boolean => !chat.hidden,
  ).map(toConversation)
  return [...created, ...sample].filter(
    (conversation: MedaskDoctorsApiConversation): boolean => !deleted.has(conversation.id),
  )
}

function message(params: {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  status?: string
  documentIds?: string[]
}): MedaskDoctorsApiMessage {
  return {
    id: params.id,
    conversation_id: params.conversationId,
    role: params.role,
    status: params.status ?? 'completed',
    request_id: `request-${params.id}`,
    content: params.content,
    lattice_message_id: null,
    lattice_conversation_id: null,
    model_name: null,
    tokens_in: null,
    tokens_out: null,
    latency_ms: null,
    error_code: params.status === 'failed' ? 'upstream_error' : null,
    error_message: params.status === 'failed' ? 'This answer could not be completed.' : null,
    structured_payload: params.documentIds ? { conversation_document_ids: params.documentIds } : null,
  }
}

function documentsFor(id: string): MedaskDoctorsApiConversationDocument[] {
  const uploaded = (DEMO_UPLOADED_DOCUMENTS.get(id) ?? []) as unknown as MedaskDoctorsApiConversationDocument[]
  const flags: string[] = activeScenario()?.flags ?? []
  // The sample atrial fibrillation chat starts with three files when the scenario asks for them.
  if (id !== 'chat-2' || !flags.includes('attached')) {
    return uploaded
  }
  const when: string = new Date(Date.now() - 2 * HOUR_MS).toISOString()
  const build = (docId: string, name: string, type: string, bytes: number): MedaskDoctorsApiConversationDocument => ({
    id: docId,
    conversation_id: id,
    document_name: name,
    document_type: type,
    document_size_in_mb: Math.round((bytes / (1024 * 1024)) * 100) / 100,
    document_size_in_bytes: bytes,
    created_at: when,
    updated_at: when,
  })
  return [
    build('doc-1', 'Echo_report_Nov_2026.pdf', 'pdf', 1_240_000),
    build('doc-2', 'ECG_12_lead.png', 'png', 412_000),
    build('doc-3', 'Discharge_summary.docx', 'docx', 86_000),
    ...uploaded,
  ]
}

function messagesFor(id: string): MedaskDoctorsApiMessage[] {
  const chat: ChatData | undefined = chatFor(id)
  if (!chat || isEmptyPatientChat(id)) {
    return []
  }
  const flags: string[] = activeScenario()?.flags ?? []
  // "Live" views load the question only; the answer then arrives over the stream.
  if (flags.includes('question-only')) {
    return []
  }
  const attached: string[] | undefined =
    id === 'chat-2' && flags.includes('attached') ? ['doc-1', 'doc-2'] : undefined
  const first: MedaskDoctorsApiMessage[] = [
    message({ id: `${id}-q1`, conversationId: id, role: 'user', content: chat.question, documentIds: attached }),
  ]
  if (flags.includes('failed')) {
    first.push(message({ id: `${id}-a1`, conversationId: id, role: 'assistant', content: '', status: 'failed' }))
    return first
  }
  first.push(message({ id: `${id}-a1`, conversationId: id, role: 'assistant', content: chat.answerMd.trim(), documentIds: attached }))
  ;(chat.turns ?? []).forEach((turn, index: number): void => {
    first.push(message({ id: `${id}-q${index + 2}`, conversationId: id, role: 'user', content: turn.question }))
    first.push(message({ id: `${id}-a${index + 2}`, conversationId: id, role: 'assistant', content: turn.answerMd.trim() }))
  })
  return first
}

export const DEMO_CHAT_HANDLERS: Record<string, (request: { body: Record<string, unknown>; url: URL }) => unknown> = {
  'GET /conversations': listConversations,
  'POST /conversations': ({ body }): unknown => {
    const id: string = `chat-new-${created.length + 1}`
    const now: string = new Date().toISOString()
    created.unshift({
      id,
      doctor_id: DOCTOR_ID,
      lattice_conversation_id: null,
      title: typeof body.title === 'string' ? body.title : 'New conversation',
      created_at: now,
      updated_at: now,
    })
    return { conversation_id: id, lattice_conversation_id: null, title: created[0]?.title ?? null, created_at: now }
  },
  'GET /conversations/:id': ({ url }): unknown => {
    const id: string = url.pathname.split('/').pop() ?? ''
    return listConversations().find((item: MedaskDoctorsApiConversation): boolean => item.id === id)
      ?? CHATS.filter((chat: ChatData): boolean => conversationId(chat) === id).map(toConversation)[0]
      ?? patientConversation(id)
  },
  'PATCH /conversations/:id': ({ url, body }): unknown => {
    const id: string = url.pathname.split('/').pop() ?? ''
    renamed.set(id, String(body.title))
    return listConversations().find((item: MedaskDoctorsApiConversation): boolean => item.id === id)
  },
  'DELETE /conversations/:id': ({ url }): unknown => {
    deleted.add(url.pathname.split('/').pop() ?? '')
    return {}
  },
  'GET /conversations/:id/messages': ({ url }): unknown => messagesFor(url.pathname.split('/')[5] ?? ''),
  'GET /conversations/:id/documents': ({ url }): unknown => documentsFor(url.pathname.split('/')[5] ?? ''),
  'DELETE /conversations/:id/documents/:document_id': (): unknown => ({}),
  'GET /search': ({ url }): unknown => {
    const query: string = (url.searchParams.get('q') ?? '').toLowerCase()
    const chats = listConversations()
      .filter((item: MedaskDoctorsApiConversation): boolean => (item.title ?? '').toLowerCase().includes(query))
      .map((item: MedaskDoctorsApiConversation) => ({ id: item.id, type: 'chat', title: item.title, meta: 'Chat' }))
    const patients = [
      { id: 'ravi-kumar', type: 'patient', title: 'Ravi Kumar', meta: '58 · Male · Type 2 diabetes, CKD stage 3b', initials: 'RK', avatar_tone: 'teal' },
      { id: 'meera-nair', type: 'patient', title: 'Meera Nair', meta: '64 · Female · Atrial fibrillation', initials: 'MN', avatar_tone: 'warm' },
    ].filter((item): boolean => `${item.title} ${item.meta}`.toLowerCase().includes(query))
    return { items: [...patients, ...chats] }
  },
}

// ── The live answer ────────────────────────────────────────────────────

const LIVE_STATUS_MESSAGES: string[] = [
  'Analyzing query and planning search strategy...',
  'Searching for evidence (iteration 1/3, Discovery phase)...',
  'Evaluating evidence coverage (iteration 1/3, Discovery phase)...',
  'Synthesizing final answer...',
]

function frame(event: string, data: Record<string, unknown>): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve: () => void): void => {
    window.setTimeout(resolve, ms)
  })
}

/** Answer the stream call the way the server does: status lines, then the text in pieces, then "completed". */
export function demoChatStream(params: { conversationId: string; body: Record<string, unknown> }): Response {
  const requestId: string = `request-${Date.now()}`
  const flags: string[] = activeScenario()?.flags ?? []
  const question: string = String(params.body.content ?? '')
  const chat: ChatData | undefined = chatFor(params.conversationId)
  const isMedical: boolean = !/prime minister|weather|cricket|football/i.test(question)
  const answer: string = !isMedical
    ? NON_MEDICAL_REPLY
    : (chat && chat.answerMd !== NON_MEDICAL_REPLY ? chat.answerMd : (CHATS[0]?.answerMd ?? '')).trim()
  const encoder: TextEncoder = new TextEncoder()

  const stream: ReadableStream<Uint8Array> = new ReadableStream<Uint8Array>({
    async start(controller: ReadableStreamDefaultController<Uint8Array>): Promise<void> {
      const send = (text: string): void => controller.enqueue(encoder.encode(text))

      // "Waiting": the server has taken the question and said nothing yet.
      if (flags.includes('stream-waiting')) {
        return
      }
      await pause(500)
      const statuses: string[] = flags.includes('reading-documents')
        ? ['Reading attached documents', ...LIVE_STATUS_MESSAGES]
        : LIVE_STATUS_MESSAGES
      for (const [index, statusMessage] of statuses.entries()) {
        send(frame('status', { type: 'status', request_id: requestId, message: statusMessage, state: 'TaskState.working' }))
        // "Thinking": hold on the status line named by the scenario.
        if (flags.includes('stream-thinking') && index === (flags.includes('reading-documents') ? 0 : 1)) {
          return
        }
        await pause(900)
      }
      if (flags.includes('stream-failed')) {
        send(frame('control', { type: 'error', code: 'upstream_error', request_id: requestId, message: 'This answer could not be completed.' }))
        send(frame('control', { type: 'done', request_id: requestId }))
        controller.close()
        return
      }
      for (let cursor: number = 0; cursor < answer.length; cursor += 48) {
        send(frame('delta', { type: 'delta', request_id: requestId, text: answer.slice(cursor, cursor + 48) }))
        await pause(35)
      }
      send(frame('control', {
        type: 'completed',
        data: {
          request_id: requestId,
          medask_conversation_id: params.conversationId,
          medask_user_message_id: `${requestId}-user`,
          medask_assistant_message_id: `${requestId}-assistant`,
          lattice_conversation_id: `lattice-${params.conversationId}`,
          lattice_user_message_id: `${requestId}-lattice-user`,
          lattice_assistant_message_id: `${requestId}-lattice-assistant`,
          response: answer,
          model_name: 'sample',
          tokens_in: 0,
          tokens_out: 0,
          latency_ms: 0,
        },
      }))
      send(frame('control', { type: 'done', request_id: requestId }))
      controller.close()
    },
  })

  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}
