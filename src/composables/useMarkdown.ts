import MarkdownIt from 'markdown-it'
import type { RenderRule } from 'markdown-it/lib/renderer.mjs'
import type Token from 'markdown-it/lib/token.mjs'
import { ref } from 'vue'
import type { Ref } from 'vue'

// `html: false` makes markdown-it escape any raw HTML in the source, so
// model-generated markdown is rendered safely (no embedded-HTML XSS) without a
// separate sanitizer. `linkify` auto-links bare URLs; `typographer` applies
// smart quotes/dashes.
//
// The one HTML-bearing exception is a fenced ```mermaid block, whose SVG is
// produced by mermaid itself under `securityLevel: 'strict'` — mermaid runs its
// own DOMPurify pass over the SVG and renders labels as SVG text rather than
// embedded HTML. Answer prose can therefore never reach the DOM unescaped; only
// mermaid's sanitized SVG output can.
const md: MarkdownIt = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: true,
})

const MERMAID_INFO: string = 'mermaid'

interface MarkdownRenderEnv {
  sourceLines: string[]
}

type DiagramRenderOutcome = { status: 'ready'; svg: string } | { status: 'failed' }

// Resolved diagrams are memoised by their source text. The map is a `ref` so
// that `render()` — which is called from component templates — registers a
// reactive dependency on it: when an async mermaid render lands, the watching
// component re-renders and the code-block fallback is replaced by the SVG.
const diagramOutcomes: Ref<Record<string, DiagramRenderOutcome>> = ref({})

// Deliberately NOT reactive. `render()` marks a diagram as claimed during a
// component render pass, and mutating reactive state mid-render would loop.
const claimedDiagramSources: Set<string> = new Set<string>()

let diagramElementSequence: number = 0

type MermaidModule = typeof import('mermaid').default
let mermaidModulePromise: Promise<MermaidModule> | null = null

/**
 * Load and configure mermaid on first use.
 *
 * Called by `renderDiagram` only, and only for a syntactically complete
 * diagram — mermaid is a multi-hundred-kilobyte dependency, so the dynamic
 * `import()` keeps it in its own chunk and out of the initial bundle. Answers
 * without diagrams never pay for it.
 *
 * @returns The configured mermaid module, shared across all callers.
 */
function loadMermaid(): Promise<MermaidModule> {
  if (mermaidModulePromise) {
    return mermaidModulePromise
  }
  mermaidModulePromise = import('mermaid').then((module): MermaidModule => {
    module.default.initialize({
      startOnLoad: false,
      // `strict` makes mermaid escape text in labels and DOMPurify-sanitize the
      // SVG it returns, which is what lets us inject that SVG with `v-html`.
      securityLevel: 'strict',
      theme: 'neutral',
      fontFamily: 'inherit',
      // SVG <text> labels rather than <foreignObject> HTML — one less path by
      // which model-authored label text could become live markup.
      flowchart: { htmlLabels: false },
    })
    return module.default
  })
  return mermaidModulePromise
}

/**
 * Turn one diagram source into SVG, reporting failure rather than raising.
 *
 * Called by `claimDiagram`. Every failure mode — a chunk that will not load, a
 * diagram type mermaid does not know, a syntax error the model produced — must
 * degrade to the code-block fallback, because a clinical answer has to render
 * even when its illustration does not.
 *
 * @param params.diagramSource - The raw text inside the ```mermaid fence.
 * @returns `ready` with SVG markup, or `failed`.
 */
async function renderDiagram(params: { diagramSource: string }): Promise<DiagramRenderOutcome> {
  try {
    const mermaid: MermaidModule = await loadMermaid()
    const isParseable = await mermaid.parse(params.diagramSource, { suppressErrors: true })
    if (!isParseable) {
      return { status: 'failed' }
    }
    diagramElementSequence += 1
    const { svg } = await mermaid.render(
      `doctors-mermaid-${diagramElementSequence}`,
      params.diagramSource,
    )
    return { status: 'ready', svg }
  } catch {
    return { status: 'failed' }
  }
}

/**
 * Start rendering a diagram the first time it is seen.
 *
 * Called by `mermaidFenceHtml` during a component render pass. `render()` runs
 * again on every reactive update and on every message in the list, so the
 * claimed-source guard is what stops a diagram being re-rendered — or a failed
 * one being retried — on each pass.
 *
 * @param params.diagramSource - The raw text inside the ```mermaid fence.
 */
function claimDiagram(params: { diagramSource: string }): void {
  if (claimedDiagramSources.has(params.diagramSource)) {
    return
  }
  claimedDiagramSources.add(params.diagramSource)
  void renderDiagram({ diagramSource: params.diagramSource }).then(
    (outcome: DiagramRenderOutcome): void => {
      diagramOutcomes.value = { ...diagramOutcomes.value, [params.diagramSource]: outcome }
    },
  )
}

/**
 * Report whether a fence token's closing ``` has arrived yet.
 *
 * Called by `renderMermaidFence`. markdown-it happily emits a fence token for a
 * block that is still open at end-of-input, which is the normal state while an
 * answer streams — the diagram is then a syntactically incomplete fragment that
 * must not be handed to mermaid.
 *
 * A closed fence's last mapped line is the closing marker; an open fence's last
 * mapped line is either content or the opening marker itself.
 *
 * @param params.token - The fence token being rendered.
 * @param params.sourceLines - The markdown source split into lines.
 * @returns True when the block is complete.
 */
function isFenceTerminated(params: { token: Token; sourceLines: string[] }): boolean {
  const map: [number, number] | null = params.token.map
  if (!map) {
    return false
  }
  const lastLineIndex: number = map[1] - 1
  if (lastLineIndex <= map[0]) {
    return false
  }
  return (params.sourceLines[lastLineIndex] ?? '').trim().startsWith(params.token.markup)
}

/**
 * Wrap mermaid's SVG in a container that cannot widen the message bubble.
 *
 * Called by `mermaidFenceHtml`. The styles are inline because this HTML is
 * injected with `v-html` into a scoped-CSS component, where a stylesheet rule
 * from this module would not apply.
 *
 * @param params.svg - Sanitized SVG markup returned by mermaid.
 * @returns The container HTML.
 */
function diagramContainerHtml(params: { svg: string }): string {
  return `<div class="doctors-mermaid-diagram" style="overflow-x: auto; margin: 0 0 0.75rem;">${params.svg}</div>`
}

/**
 * Choose between the rendered diagram and the code-block fallback.
 *
 * Called by `renderMermaidFence` once the fence is known to be complete.
 *
 * @param params.diagramSource - The raw text inside the ```mermaid fence.
 * @param params.fallbackHtml - markdown-it's default code-block rendering.
 * @returns Diagram HTML when mermaid has succeeded, otherwise the fallback.
 */
function mermaidFenceHtml(params: { diagramSource: string; fallbackHtml: string }): string {
  const outcome: DiagramRenderOutcome | undefined = diagramOutcomes.value[params.diagramSource]
  if (outcome?.status === 'ready') {
    return diagramContainerHtml({ svg: outcome.svg })
  }
  if (outcome?.status === 'failed') {
    return params.fallbackHtml
  }
  claimDiagram({ diagramSource: params.diagramSource })
  return params.fallbackHtml
}

/**
 * Render a ```mermaid fence, showing the source until a diagram is available.
 *
 * Called by the `fence` render rule. The fallback is markdown-it's own escaped
 * code block, so an incomplete, malformed, or still-rendering diagram simply
 * reads as the code the model wrote.
 *
 * @param params.token - The fence token being rendered.
 * @param params.sourceLines - The markdown source split into lines.
 * @param params.fallbackHtml - markdown-it's default code-block rendering.
 * @returns HTML for the fence.
 */
function renderMermaidFence(params: {
  token: Token
  sourceLines: string[]
  fallbackHtml: string
}): string {
  if (!isFenceTerminated({ token: params.token, sourceLines: params.sourceLines })) {
    return params.fallbackHtml
  }
  return mermaidFenceHtml({
    diagramSource: params.token.content.trim(),
    fallbackHtml: params.fallbackHtml,
  })
}

/** Heading text that opens the reference list in an answer. */
const REFERENCES_HEADING_PATTERN: RegExp = /^references$/i

/**
 * Wrap an answer's References section in its own element so it can be styled
 * as one block.
 *
 * The section runs from the "References" heading to the next heading of the
 * same or a higher level, or to the end of the answer. Answers without that
 * heading are left as they are.
 */
md.core.ruler.push('medask_references_section', (state): void => {
  const tokens = state.tokens
  const startIndex: number = tokens.findIndex(
    (token, index): boolean =>
      token.type === 'heading_open' &&
      REFERENCES_HEADING_PATTERN.test((tokens[index + 1]?.content ?? '').trim()),
  )
  if (startIndex === -1) {
    return
  }
  const headingLevel: number = Number((tokens[startIndex]?.tag ?? 'h6').slice(1))
  const nextHeadingOffset: number = tokens
    .slice(startIndex + 1)
    .findIndex(
      (token): boolean =>
        token.type === 'heading_open' && Number(token.tag.slice(1)) <= headingLevel,
    )
  const endIndex: number =
    nextHeadingOffset === -1 ? tokens.length : startIndex + 1 + nextHeadingOffset
  const open = new state.Token('html_block', '', 0)
  open.content = '<section class="medask-prose-references" aria-label="References">\n'
  const close = new state.Token('html_block', '', 0)
  close.content = '</section>\n'
  tokens.splice(endIndex, 0, close)
  tokens.splice(startIndex, 0, open)
})

const defaultFenceRule: RenderRule = md.renderer.rules.fence as RenderRule

md.renderer.rules.fence = (tokens, idx, options, env, self): string => {
  const fallbackHtml: string = defaultFenceRule(tokens, idx, options, env, self)
  const token: Token | undefined = tokens[idx]
  if (token?.info.trim().toLowerCase() !== MERMAID_INFO) {
    return fallbackHtml
  }
  return renderMermaidFence({
    token,
    sourceLines: (env as MarkdownRenderEnv | undefined)?.sourceLines ?? [],
    fallbackHtml,
  })
}

/**
 * Composable exposing a single `render` helper that converts a markdown string
 * to sanitized HTML for assistant answer rendering.
 *
 * Used by `DoctorsMessageList` inside its template, so `render` must stay a
 * plain synchronous call. Diagrams therefore resolve out of band: a ```mermaid
 * block renders as a code block first and is replaced by an SVG on the next
 * reactive pass.
 *
 * @returns `render(source)` → HTML string safe for `v-html`.
 */
export function useMarkdown() {
  function render(source: string): string {
    const safeSource: string = source ?? ''
    const env: MarkdownRenderEnv = { sourceLines: safeSource.split(/\r\n?|\n/) }
    return md.render(safeSource, env)
  }

  return { render }
}
