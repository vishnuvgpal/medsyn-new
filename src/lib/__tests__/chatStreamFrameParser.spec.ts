import { describe, expect, it, vi, afterEach } from 'vitest'
import { createChatStreamFrameParser } from '@/lib/chatStreamFrameParser'
import type { ChatTurnEvent } from '@/types/medaskDoctors'

interface FrameCase {
  readonly caseId: string
  readonly event: string
  readonly payload: unknown
  readonly expected: readonly ChatTurnEvent[]
  readonly chunks?: readonly string[]
  readonly raw?: string
}
const accepted: readonly FrameCase[] = [
  {
    caseId: 'A61 ordered stream',
    event: '',
    payload: null,
    chunks: [
      'event: status\ndata: {"message":"Searching"}\n\nevent: delta\ndata: {"type":"delta","text":"Hi"}\n\nevent: control\ndata: {"type":"completed","data":{"response":"Hello"}}\n\nevent: control\ndata: {"type":"done"}\n\n',
    ],
    expected: [
      { kind: 'status', statusMessage: 'Searching' },
      { kind: 'delta', text: 'Hi' },
      { kind: 'completed', response: 'Hello' },
      { kind: 'done' },
    ],
  },
  {
    caseId: 'A63 split lines',
    event: '',
    payload: null,
    chunks: ['event: delta\n', 'data: {"type":"delta","text":"Hi"}\n\n'],
    expected: [{ kind: 'delta', text: 'Hi' }],
  },
  {
    caseId: 'A61 status',
    event: 'status',
    payload: { type: 'status', message: 'Searching' },
    expected: [{ kind: 'status', statusMessage: 'Searching' }],
  },
  {
    caseId: 'A61 delta',
    event: 'delta',
    payload: { type: 'delta', text: 'Hi' },
    expected: [{ kind: 'delta', text: 'Hi' }],
  },
  {
    caseId: 'A61 completed',
    event: 'control',
    payload: { type: 'completed', data: { response: 'Hello' } },
    expected: [{ kind: 'completed', response: 'Hello' }],
  },
  {
    caseId: 'A61 done',
    event: 'control',
    payload: { type: 'done' },
    expected: [{ kind: 'done' }],
  },
  {
    caseId: 'A62',
    event: 'control',
    payload: { type: 'error', code: 'upstream_error', message: 'Failed' },
    expected: [
      { kind: 'error', errorCode: 'upstream_error', errorMessage: 'Failed' },
    ],
  },
  {
    caseId: 'A69',
    event: 'control',
    payload: { type: 'error' },
    expected: [
      {
        kind: 'error',
        errorCode: 'unknown_error',
        errorMessage: 'This answer could not be completed.',
      },
    ],
  },
  {
    caseId: 'A73',
    event: 'status',
    payload: { type: 'status', status: 'reading_attached_documents' },
    expected: [
      { kind: 'status', statusMessage: 'Reading attached documents…' },
    ],
  },
  {
    caseId: 'A74',
    event: 'status',
    payload: { message: 'Working' },
    expected: [{ kind: 'status', statusMessage: 'Working' }],
  },
]
const rejected: readonly FrameCase[] = [
  { caseId: 'A76', event: 'delta', payload: null, raw: 'SECRET', expected: [] },
  {
    caseId: 'A64',
    event: 'delta',
    payload: { type: 'completed', text: 'SECRET' },
    expected: [],
  },
  {
    caseId: 'A65',
    event: 'control',
    payload: { type: 'delta', text: 'SECRET' },
    expected: [],
  },
  {
    caseId: 'A66',
    event: 'status',
    payload: { type: 'completed', message: 'SECRET' },
    expected: [],
  },
  {
    caseId: 'A67',
    event: 'control',
    payload: { type: 'completed', data: { response: ' ' } },
    expected: [],
  },
  {
    caseId: 'A68',
    event: 'control',
    payload: { type: 'completed', data: { response: 7 } },
    expected: [],
  },
  {
    caseId: 'A70',
    event: 'control',
    payload: { type: 'unknown' },
    expected: [],
  },
  {
    caseId: 'A71',
    event: 'unknown',
    payload: { text: 'SECRET' },
    expected: [],
  },
  { caseId: 'A75', event: 'status', payload: { type: 'status' }, expected: [] },
]
describe('ChatStreamFrameParser', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks()
  })
  it.each(accepted)(
    'returns checked events: $caseId',
    (testCase: FrameCase): void => {
      const parser: ReturnType<typeof createChatStreamFrameParser> =
        createChatStreamFrameParser()
      const chunks: readonly string[] = testCase.chunks ?? [
        `event: ${testCase.event}\ndata: ${testCase.raw ?? JSON.stringify(testCase.payload)}\n\n`,
      ]
      const events: ChatTurnEvent[] = []
      chunks.forEach((chunk: string, index: number): void => {
        const parsed: readonly ChatTurnEvent[] = parser.parseChunk({
          chunk: new TextEncoder().encode(chunk),
        })
        if (index < chunks.length - 1) expect(parsed).toEqual([])
        events.push(...parsed)
      })
      expect(events).toEqual(testCase.expected)
    },
  )
  it.each(rejected)(
    'drops malformed frames without content logging: $caseId',
    (testCase: FrameCase): void => {
      const warning: import('vitest').MockInstance<
        (...values: unknown[]) => void
      > = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
      const parser: ReturnType<typeof createChatStreamFrameParser> =
        createChatStreamFrameParser()
      expect(
        parser.parseChunk({
          chunk: new TextEncoder().encode(
            `event: ${testCase.event}\ndata: ${testCase.raw ?? JSON.stringify(testCase.payload)}\n\n`,
          ),
        }),
      ).toEqual([])
      expect(JSON.stringify(warning.mock.calls)).not.toContain('SECRET')
      if (testCase.caseId === 'A75') expect(warning).not.toHaveBeenCalled()
    },
  )
  it('A61 returns status, delta, completed and done in wire order', (): void => {
    const parser: ReturnType<typeof createChatStreamFrameParser> =
      createChatStreamFrameParser()
    expect(
      parser.parseChunk({
        chunk: new TextEncoder().encode(
          'event: status\ndata: {"type":"status","message":"Searching"}\n\nevent: delta\ndata: {"type":"delta","text":"Hi"}\n\nevent: control\ndata: {"type":"completed","data":{"response":"Hello"}}\n\nevent: control\ndata: {"type":"done"}\n\n',
        ),
      }),
    ).toEqual([
      { kind: 'status', statusMessage: 'Searching' },
      { kind: 'delta', text: 'Hi' },
      { kind: 'completed', response: 'Hello' },
      { kind: 'done' },
    ])
  })
  it('A63 buffers split frames and multibyte text independently per stream', (): void => {
    const parser: ReturnType<typeof createChatStreamFrameParser> =
      createChatStreamFrameParser()
    const other: ReturnType<typeof createChatStreamFrameParser> =
      createChatStreamFrameParser()
    const bytes: Uint8Array = new TextEncoder().encode(
      'event: delta\ndata: {"type":"delta","text":"é"}\n\n',
    )
    const split: number = bytes.indexOf(195) + 1
    expect(parser.parseChunk({ chunk: bytes.slice(0, split) })).toEqual([])
    expect(other.parseChunk({ chunk: bytes.slice(split) })).toEqual([])
    expect(parser.parseChunk({ chunk: bytes.slice(split) })).toEqual([
      { kind: 'delta', text: 'é' },
    ])
  })
  it('A72 A76 logs only event and reason for invalid JSON', (): void => {
    const warning: import('vitest').MockInstance<
      (...values: unknown[]) => void
    > = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    expect(
      createChatStreamFrameParser().parseChunk({
        chunk: new TextEncoder().encode('event: delta\ndata: SECRET\n\n'),
      }),
    ).toEqual([])
    expect(warning).toHaveBeenCalledWith(
      'MedAsk: ignoring stream frame (event=delta, reason=unparseable_payload)',
    )
  })
  it('uses the last event and data lines and silently drops missing data', (): void => {
    const parser: ReturnType<typeof createChatStreamFrameParser> =
      createChatStreamFrameParser()
    expect(
      parser.parseChunk({
        chunk: new TextEncoder().encode(
          'event: status\nevent: delta\ndata: {}\ndata: {"type":"delta","text":"last"}\n\nevent: delta\n\n',
        ),
      }),
    ).toEqual([{ kind: 'delta', text: 'last' }])
  })
})
