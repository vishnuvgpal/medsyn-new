import { describe, expect, it } from 'vitest'

import {
  parseCreatedAt,
  sortConversationsByCreatedAt,
  groupConversationHistory,
} from '@/lib/medaskDoctorsConversationHistory'
import type { DoctorsConversationSummary } from '@/types/medaskDoctors'

/** Build summaries with independent creation/activity for pure-policy assertions. */
function buildConversationSummary(
  overrides: Partial<DoctorsConversationSummary> = {},
): DoctorsConversationSummary {
  return {
    id: 'conv-1',
    title: 'Synthetic',
    last_message_preview: null,
    createdAt: null,
    updated_at: '2030-01-01T00:00:00Z',
    is_patient_scoped: false,
    patient_id: null,
    ...overrides,
  }
}

describe('creation ordering', (): void => {
  it('sorts newest creation, code-unit ties and unknowns without mutation or activity', (): void => {
    const summaries: readonly DoctorsConversationSummary[] = Object.freeze([
      Object.freeze(buildConversationSummary({ id: 'z', createdAt: null })),
      Object.freeze(
        buildConversationSummary({
          id: 'b',
          createdAt: '2026-01-02T00:00:00.123456Z',
        }),
      ),
      Object.freeze(
        buildConversationSummary({
          id: 'A',
          createdAt: '2026-01-02T00:00:00.123000Z',
          updated_at: '1970-01-01T00:00:00Z',
        }),
      ),
      Object.freeze(buildConversationSummary({ id: 'a', createdAt: 'invalid' })),
      Object.freeze(
        buildConversationSummary({
          id: 'old',
          createdAt: '1970-01-01T00:00:00Z',
        }),
      ),
    ])
    const original: string = JSON.stringify(summaries)
    expect(
      sortConversationsByCreatedAt(summaries).map(
        (conversation: DoctorsConversationSummary): string => conversation.id,
      ),
    ).toEqual(['A', 'b', 'old', 'a', 'z'])
    expect(sortConversationsByCreatedAt([...summaries].reverse())).toEqual(
      sortConversationsByCreatedAt(summaries),
    )
    expect(JSON.stringify(summaries)).toBe(original)
    expect(sortConversationsByCreatedAt([summaries[0]!, summaries[0]!])).toHaveLength(2)
    expect(sortConversationsByCreatedAt([])).toEqual([])
  })
})

describe('local civil history presentation', (): void => {
  it.each([
    {
      name: 'today midnight',
      now: new Date(2027, 0, 3, 12),
      created: new Date(2027, 0, 3),
      group: 'today',
      label: null,
    },
    {
      name: 'today late',
      now: new Date(2027, 0, 3, 23, 59),
      created: new Date(2027, 0, 3, 23, 58),
      group: 'today',
      label: null,
    },
    {
      name: 'two minutes across midnight',
      now: new Date(2027, 0, 3, 0, 1),
      created: new Date(2027, 0, 2, 23, 59),
      group: 'thisWeek',
      label: '1 day ago',
    },
    {
      name: 'age two',
      now: new Date(2027, 0, 3, 12),
      created: new Date(2027, 0, 1, 12),
      group: 'thisWeek',
      label: '2 days ago',
    },
    {
      name: 'age seven',
      now: new Date(2027, 0, 3, 12),
      created: new Date(2026, 11, 27, 12),
      group: 'thisWeek',
      label: '7 days ago',
    },
    {
      name: 'age eight current year',
      now: new Date(2026, 9, 10, 12),
      created: new Date(2026, 9, 2, 12),
      group: 'older',
      label: '02/10',
    },
    {
      name: 'age thirty-six',
      now: new Date(2026, 9, 10, 12),
      created: new Date(2026, 8, 4, 12),
      group: 'older',
      label: '04/09',
    },
    {
      name: 'recent prior year',
      now: new Date(2027, 0, 3, 12),
      created: new Date(2026, 11, 31, 12),
      group: 'thisWeek',
      label: '3 days ago',
    },
    {
      name: 'older prior year not 365 days',
      now: new Date(2027, 0, 3, 12),
      created: new Date(2026, 11, 20, 12),
      group: 'older',
      label: '20/12/2026',
    },
    {
      name: 'leap yesterday',
      now: new Date(2024, 2, 1, 12),
      created: new Date(2024, 1, 29, 12),
      group: 'thisWeek',
      label: '1 day ago',
    },
    {
      name: 'leap older',
      now: new Date(2024, 2, 8, 12),
      created: new Date(2024, 1, 29, 12),
      group: 'older',
      label: '29/02',
    },
    {
      name: 'future date',
      now: new Date(2027, 0, 3, 12),
      created: new Date(2027, 0, 8, 12),
      group: 'today',
      label: null,
    },
    {
      name: 'epoch valid',
      now: new Date(2027, 0, 3, 12),
      created: new Date(1970, 0, 1, 12),
      group: 'older',
      label: '01/01/1970',
    },
  ])('$name', ({ now, created, group, label }): void => {
    const raw: string = created.toISOString()
    const groups = groupConversationHistory({
      conversations: [buildConversationSummary({ createdAt: raw })],
      now,
    })
    expect(groups.map((section): string => section.id)).toEqual([group])
    expect(groups[0]?.rows[0]?.historyDate.label).toBe(label)
    expect(groups[0]?.rows[0]?.historyDate.dateTime).toBe(raw)
    expect(groups[0]?.rows[0]?.historyDate.fullDateLabel).toContain('Created ')
    expect(groups[0]?.rows[0]?.conversation.createdAt).toBe(raw)
  })
  it('omits empty sections and puts unknown rows after known Older', (): void => {
    const now: Date = new Date(2027, 0, 3, 12)
    expect(groupConversationHistory({ conversations: [], now })).toEqual([])
    const groups = groupConversationHistory({
      conversations: [
        buildConversationSummary({ id: 'unknown' }),
        buildConversationSummary({
          id: 'known',
          createdAt: new Date(2026, 11, 20, 12).toISOString(),
        }),
      ],
      now,
    })
    expect(groups.map((group): string => group.id)).toEqual(['older'])
    expect(groups[0]?.rows.map((row): string => row.conversation.id)).toEqual(['known', 'unknown'])
    expect(groups[0]?.rows[1]?.historyDate).toEqual({
      label: 'Date unavailable',
      dateTime: null,
      fullDateLabel: 'Date unavailable',
    })
  })
})

describe('strict creation instant parsing', (): void => {
  it.each([
    null,
    undefined,
    '',
    ' ',
    123,
    {},
    'garbage',
    '2026-02-28',
    '2026-02-28T12:00:00',
    '2026-02-30T12:00:00Z',
    '2026-13-01T00:00:00Z',
    '2026-00-01T00:00:00Z',
    '2026-01-00T00:00:00Z',
    '2026-01-01T24:00:00Z',
    '2026-01-01T00:60:00Z',
    '2026-01-01T00:00:60Z',
    '2026-01-01T00:00:00+24:00',
    '2026-01-01T00:00:00+00:60',
    '2026-01-01T00:00:00.1234567Z',
  ])('returns unknown for malformed value %j', (value: unknown): void => {
    expect(parseCreatedAt(value)).toBeNull()
  })

  it.each([
    '2026-06-28T10:00:00.000000+00:00',
    '2026-06-28T10:00:00Z',
    '2024-02-29T10:00:00.123456+05:30',
    '1970-01-01T00:00:00Z',
    '0000-02-29T00:00:00Z',
    '0099-12-31T23:59:59-05:00',
  ])('accepts finite explicit-zone instant %s', (value: string): void => {
    expect(parseCreatedAt(value)?.toISOString()).toBe(new Date(value).toISOString())
  })
})

describe('timezone calendar invariants', (): void => {
  it.each([new Date(2026, 2, 8), new Date(2026, 10, 1)])(
    'ages through DST civil day at %s',
    (created: Date): void => {
      const now: Date = new Date(created.getFullYear(), created.getMonth(), created.getDate() + 1)
      if (process.env.TZ === 'America/New_York') {
        expect(now.getTimezoneOffset()).not.toBe(created.getTimezoneOffset())
        expect(Math.abs(now.getTime() - created.getTime())).toBe(
          created.getMonth() === 2 ? 23 * 3600000 : 25 * 3600000,
        )
      }
      expect(
        groupConversationHistory({
          conversations: [buildConversationSummary({ createdAt: created.toISOString() })],
          now,
        })[0]?.rows[0]?.historyDate.label,
      ).toBe('1 day ago')
    },
  )
  it('groups offset instants by local date, not their UTC/string prefix', (): void => {
    const now: Date = new Date(2027, 0, 3, 12)
    const created: Date = new Date(2027, 0, 2, 23, 59)
    const groups = groupConversationHistory({
      conversations: [buildConversationSummary({ createdAt: created.toISOString() })],
      now,
    })
    expect(groups[0]?.rows[0]?.historyDate.label).toBe('1 day ago')
    const future: string = new Date(2027, 0, 4, 12).toISOString()
    expect(
      groupConversationHistory({
        conversations: [
          buildConversationSummary({
            id: 'today',
            createdAt: now.toISOString(),
          }),
          buildConversationSummary({ id: 'future', createdAt: future }),
        ],
        now,
      })[0]?.rows.map((row): string => row.conversation.id),
    ).toEqual(['future', 'today'])
  })
})
