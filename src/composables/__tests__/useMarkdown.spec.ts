import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, watchEffect } from 'vue'

// `mermaid` is pulled in with a dynamic `import()` so it stays out of the
// initial bundle. `vi.mock` intercepts that dynamic import too, which keeps
// these tests off the real (very heavy, DOM-measuring) mermaid renderer.
const mermaidMock = vi.hoisted(() => ({
  initialize: vi.fn(),
  parse: vi.fn(),
  render: vi.fn(),
}))

vi.mock('mermaid', () => ({ default: mermaidMock }))

const DIAGRAM_SOURCE: string = 'graph TD\n  A[CBC] --> B[Ferritin]'
const TERMINATED_ANSWER: string = `Suggested pathway:\n\n\`\`\`mermaid\n${DIAGRAM_SOURCE}\n\`\`\`\n\nRepeat as needed.`
const STREAMING_ANSWER: string = 'Suggested pathway:\n\n```mermaid\ngraph TD\n  A[CBC] -->'

type RenderMarkdown = (source: string) => string

/**
 * Import a pristine copy of the composable for the test about to run.
 *
 * `useMarkdown` memoises resolved diagrams in module scope, so without a module
 * registry reset one test's cached SVG would satisfy the next test's
 * assertions.
 *
 * @returns The `render` function from a freshly evaluated module instance.
 */
async function freshRender(): Promise<RenderMarkdown> {
  const module = await import('@/composables/useMarkdown')
  return module.useMarkdown().render
}

describe('useMarkdown', (): void => {
  beforeEach((): void => {
    vi.resetModules()
    mermaidMock.initialize.mockReset()
    mermaidMock.parse.mockReset()
    mermaidMock.render.mockReset()
    mermaidMock.parse.mockResolvedValue({ diagramType: 'flowchart' })
    mermaidMock.render.mockResolvedValue({ svg: '<svg id="d"><g>diagram</g></svg>' })
  })

  describe('markdown rendering', (): void => {
    it('renders ordinary markdown to html', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      const html: string = render('Iron studies are **indicated**.')

      expect(html).toContain('<strong>indicated</strong>')
    })

    it('renders an empty source without throwing', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      expect(render('')).toBe('')
    })

    it('escapes raw html so the html:false guard still holds', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      const html: string = render('<img src=x onerror="alert(1)">')

      expect(html).toContain('&lt;img')
      expect(html).not.toContain('<img')
    })

    it('leaves non-mermaid fences to the default renderer and never loads mermaid', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      const html: string = render('```python\nprint("hi")\n```')

      await vi.waitFor((): void => expect(html).toContain('language-python'))
      expect(mermaidMock.parse).not.toHaveBeenCalled()
    })
  })

  describe('streaming / partial diagrams', (): void => {
    it('renders an unterminated mermaid fence as a code block', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      const html: string = render(STREAMING_ANSWER)

      expect(html).toContain('<code class="language-mermaid">')
      expect(html).toContain('A[CBC] --&gt;')
      expect(html).not.toContain('doctors-mermaid-diagram')
    })

    it('does not hand a half-streamed diagram to mermaid', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      render(STREAMING_ANSWER)
      await new Promise((resolve): void => {
        setTimeout(resolve, 0)
      })

      expect(mermaidMock.parse).not.toHaveBeenCalled()
      expect(mermaidMock.render).not.toHaveBeenCalled()
    })

    it('renders a fence that opened but has no content yet without throwing', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      expect((): string => render('Pathway:\n\n```mermaid\n')).not.toThrow()
    })

    it('renders the diagram once the closing fence arrives', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      render(STREAMING_ANSWER)
      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => {
        expect(render(TERMINATED_ANSWER)).toContain('<svg id="d">')
      })
      expect(mermaidMock.parse).toHaveBeenCalledWith(DIAGRAM_SOURCE, { suppressErrors: true })
    })
  })

  describe('completed diagrams', (): void => {
    it('renders a code block on the first pass, before mermaid has resolved', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      const html: string = render(TERMINATED_ANSWER)

      expect(html).toContain('<code class="language-mermaid">')
      expect(html).not.toContain('<svg')
    })

    it('swaps in the mermaid svg wrapped in a scrollable container', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => {
        expect(render(TERMINATED_ANSWER)).toContain('<svg id="d"><g>diagram</g></svg>')
      })
      const html: string = render(TERMINATED_ANSWER)
      expect(html).toContain('class="doctors-mermaid-diagram"')
      expect(html).toContain('overflow-x: auto')
      expect(html).not.toContain('<code class="language-mermaid">')
    })

    it('keeps the surrounding answer prose intact around the diagram', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => {
        expect(render(TERMINATED_ANSWER)).toContain('<svg')
      })
      const html: string = render(TERMINATED_ANSWER)
      expect(html).toContain('Suggested pathway:')
      expect(html).toContain('Repeat as needed.')
    })

    it('renders a given diagram only once however often render is called', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)
      render(TERMINATED_ANSWER)
      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => {
        expect(render(TERMINATED_ANSWER)).toContain('<svg')
      })
      render(TERMINATED_ANSWER)
      expect(mermaidMock.render).toHaveBeenCalledTimes(1)
    })

    it('initialises mermaid with the strict security level', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => expect(mermaidMock.initialize).toHaveBeenCalled())
      expect(mermaidMock.initialize).toHaveBeenCalledWith(
        expect.objectContaining({ securityLevel: 'strict', startOnLoad: false }),
      )
    })
  })

  describe('malformed diagrams', (): void => {
    it('keeps the code block when mermaid cannot parse the diagram', async (): Promise<void> => {
      mermaidMock.parse.mockResolvedValue(false)
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => expect(mermaidMock.parse).toHaveBeenCalled())
      const html: string = render(TERMINATED_ANSWER)
      expect(html).toContain('<code class="language-mermaid">')
      expect(html).toContain('Repeat as needed.')
      expect(mermaidMock.render).not.toHaveBeenCalled()
    })

    it('keeps the code block when mermaid throws while rendering', async (): Promise<void> => {
      mermaidMock.render.mockRejectedValue(new Error('no renderer for diagram type'))
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => expect(mermaidMock.render).toHaveBeenCalled())
      const html: string = render(TERMINATED_ANSWER)
      expect(html).toContain('<code class="language-mermaid">')
      expect(html).toContain('Repeat as needed.')
    })

    it('keeps the code block when the mermaid module itself fails to load', async (): Promise<void> => {
      mermaidMock.initialize.mockImplementation((): never => {
        throw new Error('mermaid chunk unavailable')
      })
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)

      await vi.waitFor((): void => expect(mermaidMock.initialize).toHaveBeenCalled())
      const html: string = render(TERMINATED_ANSWER)
      expect(html).toContain('<code class="language-mermaid">')
    })

    it('does not retry a diagram that already failed', async (): Promise<void> => {
      mermaidMock.parse.mockResolvedValue(false)
      const render: RenderMarkdown = await freshRender()

      render(TERMINATED_ANSWER)
      await vi.waitFor((): void => expect(mermaidMock.parse).toHaveBeenCalledTimes(1))
      render(TERMINATED_ANSWER)
      render(TERMINATED_ANSWER)
      await new Promise((resolve): void => {
        setTimeout(resolve, 0)
      })

      expect(mermaidMock.parse).toHaveBeenCalledTimes(1)
    })

    it('escapes the diagram source in the code block fallback', async (): Promise<void> => {
      mermaidMock.parse.mockResolvedValue(false)
      const render: RenderMarkdown = await freshRender()

      const html: string = render('```mermaid\ngraph TD\n  A["</code><script>alert(1)</script>"]\n```')

      expect(html).not.toContain('<script>')
      expect(html).toContain('&lt;script&gt;')
    })
  })

  describe('reactivity', (): void => {
    it('re-runs a watching effect when the diagram finishes rendering', async (): Promise<void> => {
      const render: RenderMarkdown = await freshRender()
      const source = ref<string>(TERMINATED_ANSWER)
      const renderedHtml = ref<string>('')
      const scope = effectScope()

      scope.run((): void => {
        watchEffect((): void => {
          renderedHtml.value = render(source.value)
        })
      })
      await nextTick()
      const firstPass: string = renderedHtml.value

      await vi.waitFor((): void => {
        expect(renderedHtml.value).toContain('<svg')
      })

      expect(firstPass).toContain('<code class="language-mermaid">')
      scope.stop()
    })
  })
})
