import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import DoctorsSummaryPanel from '@/plugins/summary/components/DoctorsSummaryPanel.vue'
import { useClipboard } from '@/composables/useClipboard'
import type {
  DoctorsClinicalSummary,
  DoctorsClinicalSummarySection,
} from '@/types/medaskDoctors'

// The panel copies through the project's clipboard composable, so the test
// mocks that rather than navigator.clipboard, which jsdom exposes read-only.
vi.mock('@/composables/useClipboard', (): { useClipboard: () => { copyText: ReturnType<typeof vi.fn> } } => {
  const copyText = vi.fn().mockResolvedValue(true)
  return { useClipboard: (): { copyText: typeof copyText } => ({ copyText }) }
})

const DISCLOSURE: string =
  'This summary is not safety-reviewed the way individual answers are. AI summarisation can make mistakes. A conversation summarised can cover several topics, so please review it with an expert before using it.'

function section(
  topicId: string,
  title: string,
  overrides: Partial<DoctorsClinicalSummarySection> = {},
): DoctorsClinicalSummarySection {
  return {
    topic_id: topicId,
    title,
    body: `${title} body text.`,
    safety: [],
    ...overrides,
  }
}

function summaryRow(overrides: Partial<DoctorsClinicalSummary> = {}): DoctorsClinicalSummary {
  return {
    id: 'summary-1',
    conversation_id: 'conv-1',
    status: 'ready',
    sections: [],
    also_discussed: null,
    failure_reason: null,
    topic_count: 0,
    exchange_count: 0,
    review_points: [],
    started_at: '2026-10-15T10:00:00.000Z',
    completed_at: '2026-10-15T10:00:30.000Z',
    created_at: '2026-10-15T10:00:00.000Z',
    ...overrides,
  }
}

function mountPanel(summary: DoctorsClinicalSummary | null) {
  return mount(DoctorsSummaryPanel, {
    props: {
      summary,
      isOpen: true,
    },
  })
}

describe('DoctorsSummaryPanel', (): void => {
  it('renders every section plus the closing line', (): void => {
    const wrapper = mountPanel(
      summaryRow({
        sections: [
          section('T1', 'Anticoagulation'),
          section('T2', 'Renal dosing'),
          section('T3', 'Bleeding risk'),
        ],
        also_discussed: 'Also discussed: statin intolerance and INR targets.',
        topic_count: 5,
        exchange_count: 17,
      }),
    )

    const text: string = wrapper.text()
    expect(text).toContain('Anticoagulation')
    expect(text).toContain('Renal dosing')
    expect(text).toContain('Bleeding risk')
    expect(text).toContain('Also discussed: statin intolerance')
  })

  it('renders a single-section summary with no closing line', (): void => {
    const wrapper = mountPanel(
      summaryRow({
        sections: [section('T1', 'Anticoagulation')],
        also_discussed: null,
        topic_count: 1,
        exchange_count: 4,
      }),
    )

    expect(wrapper.findAll('.doctors-summary-section')).toHaveLength(1)
    expect(wrapper.find('.doctors-summary-also-discussed').exists()).toBe(false)
  })

  it('reads the header counts from the row', (): void => {
    const wrapper = mountPanel(summaryRow({ topic_count: 3, exchange_count: 17 }))

    expect(wrapper.text()).toContain('3 topics · 17 exchanges')
  })

  it('singularises a one-topic, one-exchange conversation', (): void => {
    const wrapper = mountPanel(summaryRow({ topic_count: 1, exchange_count: 1 }))

    expect(wrapper.text()).toContain('1 topic · 1 exchange')
  })

  it('shows no sources count or sources list (27.a.7)', (): void => {
    const wrapper = mountPanel(
      summaryRow({ topic_count: 2, sections: [section('T1', 'Anticoagulation')] }),
    )

    expect(wrapper.text()).not.toContain('Sources')
  })

  it('offers Summarise and no footer when nothing has been generated', (): void => {
    const wrapper = mountPanel(null)

    expect(wrapper.text()).toContain('No summary yet')
    expect(wrapper.find('.doctors-summary-footer').exists()).toBe(false)
  })

  it('shows progress while a generation runs', (): void => {
    const wrapper = mount(DoctorsSummaryPanel, {
      props: {
        summary: summaryRow({ status: 'pending', sections: null }),
        isOpen: true,
        progressLabel: 'Writing the summary',
      },
    })

    expect(wrapper.text()).toContain('Writing the summary')
    expect(wrapper.find('.doctors-summary-skeleton').exists()).toBe(true)
  })

  it('shows the failure reason and offers to try again', async (): Promise<void> => {
    const wrapper = mountPanel(
      summaryRow({
        status: 'failed',
        sections: null,
        failure_reason: 'vocabulary: 7.5mg (number_with_unit)',
      }),
    )

    expect(wrapper.text()).toContain('did not pass its checks')
    expect(wrapper.text()).toContain('7.5mg')

    await wrapper.find('.doctors-summary-primary').trigger('click')
    expect(wrapper.emitted('regenerate')).toHaveLength(1)
  })

  it('shows no sections for a failed generation', (): void => {
    const wrapper = mountPanel(
      summaryRow({ status: 'failed', sections: null, failure_reason: 'citations' }),
    )

    expect(wrapper.findAll('.doctors-summary-section')).toHaveLength(0)
  })

  it('never exports through a bare link', (): void => {
    // A browser navigation carries no Authorization header, so a link would
    // download the 401 envelope. This is the test that was missing.
    const wrapper = mountPanel(summaryRow({ sections: [section('T1', 'Anticoagulation')] }))

    expect(wrapper.find('a[download]').exists()).toBe(false)
    expect(wrapper.find('a[href*="summary.pdf"]').exists()).toBe(false)
  })

  it('cannot export while a generation is still pending', (): void => {
    const wrapper = mountPanel(summaryRow({ status: 'pending', sections: null }))

    const downloadButton = wrapper.findAll('.doctors-summary-action')[2]
    expect(downloadButton!.attributes('disabled')).toBeDefined()
  })

  it('emits download when Download PDF is pressed on a ready summary', async (): Promise<void> => {
    const wrapper = mountPanel(summaryRow({ sections: [section('T1', 'Anticoagulation')] }))

    const downloadButton = wrapper.findAll('.doctors-summary-action')[2]
    await downloadButton!.trigger('click')

    expect(wrapper.emitted('download')).toHaveLength(1)
  })

  it('copies the note as plain text', async (): Promise<void> => {
    const { copyText } = useClipboard()

    const wrapper = mountPanel(
      summaryRow({
        sections: [
          section('T1', 'Anticoagulation', {
            safety: ['Do not add aspirin.'],
          }),
        ],
        also_discussed: 'Also discussed: statin intolerance.',
      }),
    )
    const copyButton = wrapper.findAll('.doctors-summary-action')[1]
    expect(copyButton).toBeDefined()
    await copyButton!.trigger('click')

    const copied: string = vi.mocked(copyText).mock.calls[0]![0]
    expect(copied).toContain('Anticoagulation')
    expect(copied).toContain('Safety: Do not add aspirin.')
    expect(copied).not.toContain('Sources')
    expect(copied).toContain('Also discussed: statin intolerance.')
    expect(copied.endsWith(DISCLOSURE)).toBe(true)
  })

  it('shows the not-safety-reviewed disclosure with a ready note', (): void => {
    const wrapper = mountPanel(summaryRow({ sections: [section('T1', 'Anticoagulation')] }))

    const disclosure = wrapper.find('.doctors-summary-disclosure')
    expect(disclosure.exists()).toBe(true)
    expect(disclosure.attributes('role')).toBe('note')
    expect(disclosure.text()).toBe(DISCLOSURE)
  })

  it('places the disclosure at the bottom, after the note', (): void => {
    const wrapper = mountPanel(
      summaryRow({
        sections: [section('T1', 'Anticoagulation')],
        also_discussed: 'Also discussed: statin intolerance.',
      }),
    )

    const content: Element = wrapper.find('.doctors-summary-content').element
    expect(content.lastElementChild?.classList.contains('doctors-summary-disclosure')).toBe(true)
  })

  it('lists review points at the end, grouped by topic, before the disclosure', (): void => {
    const wrapper = mountPanel(
      summaryRow({
        sections: [section('T1', 'Anticoagulation'), section('T2', 'GLP-1 medicines')],
        also_discussed: 'Also discussed: statin intolerance.',
        review_points: [
          { topic_name: null, text: 'Missed covering: Metformin.' },
          { topic_name: 'GLP-1 medicines', text: 'Missed covering: Pair GLP-1 with exercise.' },
          { topic_name: 'GLP-1 medicines', text: 'To check: 2.4 mg.' },
        ],
      }),
    )

    const review = wrapper.find('.doctors-summary-review')
    expect(review.exists()).toBe(true)
    expect(review.find('h3').text()).toBe('To be reviewed by a medical professional')
    expect(review.find('.doctors-summary-review-general').text()).toContain('Missed covering: Metformin.')
    const topics = review.findAll('.doctors-summary-review-topic')
    expect(topics).toHaveLength(1)
    expect(topics[0]!.find('.doctors-summary-review-topic-name').text()).toBe('GLP-1 medicines')
    expect(topics[0]!.findAll('li').map((item) => item.text())).toEqual([
      'Missed covering: Pair GLP-1 with exercise.',
      'To check: 2.4 mg.',
    ])

    const children: Element[] = Array.from(
      wrapper.find('.doctors-summary-content').element.children,
    )
    const reviewIndex: number = children.indexOf(review.element)
    const alsoIndex: number = children.indexOf(
      wrapper.find('.doctors-summary-also-discussed').element,
    )
    expect(reviewIndex).toBeGreaterThan(alsoIndex)
    expect(children[children.length - 1]!.classList.contains('doctors-summary-disclosure')).toBe(
      true,
    )
  })

  it('shows no review section when there are no review points', (): void => {
    const wrapper = mountPanel(summaryRow({ sections: [section('T1', 'Anticoagulation')] }))

    expect(wrapper.find('.doctors-summary-review').exists()).toBe(false)
  })

  it('copies the review points after the note and before the disclosure', async (): Promise<void> => {
    const { copyText } = useClipboard()
    const wrapper = mountPanel(
      summaryRow({
        sections: [section('T1', 'Anticoagulation')],
        review_points: [{ topic_name: 'Anticoagulation', text: 'To check: 7.5 mg.' }],
      }),
    )

    await wrapper.findAll('.doctors-summary-action')[1]!.trigger('click')

    const calls: [text: string][] = vi.mocked(copyText).mock.calls
    const copied: string = calls[calls.length - 1]![0]
    const heading: number = copied.indexOf('To be reviewed by a medical professional')
    expect(heading).toBeGreaterThan(copied.indexOf('Anticoagulation body text.'))
    expect(copied.indexOf('Anticoagulation\n- To check: 7.5 mg.')).toBeGreaterThan(heading)
    expect(copied.endsWith(DISCLOSURE)).toBe(true)
  })

  it('shows no disclosure when there is no note to read', (): void => {
    const empty = mountPanel(null)
    const failed = mountPanel(summaryRow({ status: 'failed', failure_reason: 'A dose.' }))

    expect(empty.find('.doctors-summary-disclosure').exists()).toBe(false)
    expect(failed.find('.doctors-summary-disclosure').exists()).toBe(false)
  })

  it('shows a load error instead of offering a new summary, with a retry', async (): Promise<void> => {
    const wrapper = mount(DoctorsSummaryPanel, {
      props: { summary: null, isOpen: true, errorMessage: 'The summary service is unavailable.' },
    })

    expect(wrapper.find('.doctors-summary-error').text()).toContain('The summary service is unavailable.')
    expect(wrapper.text()).not.toContain('Summarise this conversation')
    await wrapper.find('.doctors-summary-error button').trigger('click')
    expect(wrapper.emitted('summarise')).toHaveLength(1)
  })

  it('shows an error alongside a note it could not act on', (): void => {
    const wrapper = mount(DoctorsSummaryPanel, {
      props: { summary: summaryRow(), isOpen: true, errorMessage: 'Could not download the PDF.' },
    })

    expect(wrapper.find('[role="alert"]').text()).toContain('Could not download the PDF.')
    expect(wrapper.text()).toContain(DISCLOSURE)
  })

  it('shows no error when there is none', (): void => {
    const wrapper = mountPanel(summaryRow())

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('emits close when the header close button is pressed', async (): Promise<void> => {
    const wrapper = mountPanel(summaryRow())

    await wrapper.find('.doctors-summary-close').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('is hidden when not open', (): void => {
    const wrapper = mount(DoctorsSummaryPanel, {
      props: { summary: summaryRow(), isOpen: false },
    })

    expect(wrapper.find('.doctors-summary-panel').classes()).not.toContain('is-open')
  })
})
