# MedAsk Doctors App

Standalone Vue 3 / TypeScript application for the MedAsk doctors product.

## Commands

```bash
cd medask_doctors_app
npm install
npm run dev
npm run test
npm run build
```

The repository tracks a pnpm lockfile and has a local `node_modules/` tree. When
`pnpm` is unavailable or its script shim is unreliable, run the verified local
binaries instead:

```bash
./node_modules/.bin/vitest run
./node_modules/.bin/vue-tsc -b && ./node_modules/.bin/vite build
```

## ConversationDocuments (Feature 44)

The active chat view loads the doctor-owned **ConversationDocument** library
alongside the conversation. The documents panel is open by default and its
top-bar `Documents · <count>` toggle and mobile backdrop use Pinia store
actions rather than direct view mutation. Document count never overrides a
doctor's manual panel choice.

- **Attach-first lifecycle:** on `/mda/chat`, composer and panel upload surfaces
  emit accepted files to `useNewConversationUploadCoordinator`. It obtains the
  server-authoritative id via `POST /conversations`, records the handoff,
  awaits `router.replace('/chat/<id>')`, and only then sends multipart bytes to
  `/conversations/<id>/documents`. The store resets stale conversation state on
  every empty-route entry and shares one fresh-route creation reservation across
  simultaneous first-message and upload gestures. The active view reconciles its
  initial document list with handoff placeholders, so a delayed list response
  cannot erase or duplicate an in-flight upload.
- **Sidebar naming for upload-first conversations.** Attach-first creation
  reserves the conversation with an EMPTY title (no question exists yet), so
  the sidebar falls back to "New conversation". The first question is the title
  authority: when it is sent, `backfillConversationTitleFromQuestion` renames
  the conversation (`PATCH /conversations/<id>`) to the question-derived title
  so the sidebar names the chat. It is fire-and-forget (never delays the
  stream), guarded to run only while the conversation is untitled, and never
  clobbers a question-first or manually-renamed title.
- **Every completed upload attaches to the next turn.** Uploading a document
  into this conversation — via the composer paperclip/drag-drop OR the
  right-hand panel dropzone — pushes its id into `pendingAttachmentIds`, so the
  next send carries it in `conversation_document_ids`. The earlier
  `attachToComposer:false`-for-panel split let a sidebar upload finish without
  ever attaching, so the stream shipped `conversation_document_ids: []` and the
  LLM answered without the document. `attachToComposer` now only distinguishes
  the entry point; it never withholds the attach. (To send WITHOUT the just-
  uploaded document, remove its chip in the composer first.)
- **Send is gated on settled uploads.** The store tracks in-flight uploads
  (`hasUploadsInFlight`) and exposes `waitForDocumentUploads()`. While any
  upload is unsettled the composer disables the send button (spinner + "you
  can send as soon as every upload finishes" hint) and ignores Enter; the
  panel card shows the per-file progress bar until the row turns ready. Every
  send path — composer submit and the `pendingFirstMessage` auto-send after
  the attach-first route handoff — awaits `waitForDocumentUploads()` BEFORE
  consuming `pendingAttachmentIds`. This closes the first-session race where a
  submit fired mid-upload consumed an empty id list and the LLM received the
  question with no document context (`conversation_document_ids: []`).
- Existing ready documents can be reattached from the library. The outgoing SSE
  request carries `conversation_document_ids`; the stream's
  `reading_attached_documents` status maps to **Reading attached documents…**.
- User transcript bubbles resolve those ids into document pills. Assistant
  bubbles show **Answer used N attached document(s)** for the corresponding
  turn. The UI intentionally does not receive `doctor_id`, object-storage keys,
  or a thumbnail URL.
- The UI rejects legacy `.doc`; allowed formats are PDF, DOCX, TXT, MD, JPG,
  JPEG, PNG, SVG, and WEBP, up to 50 MB. Object keys are backend-generated and
  collision-safe.

The strongest automated browser-boundary coverage currently available is Vitest
component/store/composable coverage. This app has no configured browser runner
or `test:e2e` script (Playwright/Cypress are not project dependencies), so browser geometry is not covered by that configured suite. Disposable
operator-authorized browser checks may serve a compiled SPA with synthetic API
fixtures without introducing permanent browser infrastructure. The lifecycle boundary test covers library document → reattach/send →
SSE reading state → resolved transcript document data → delete action; focused
component tests assert rendered user pills and assistant traceability tags.

## Notes

- This app is intentionally separate from `web/`.
- Root routes mirror the reference prototype (`/`, `/forgot-password`,
  `/profile`, `/coupon`, `/welcome`, `/chat`).
- Post-MVP routes remain present behind flags.

## Bounded chat layout (54.a)

Only empty and active chat opt into `DoctorsSidebarShell.viewportBounded`.
The shell allocates `100vh` with a `100dvh` override; settings and all four
patient callers retain the natural-height default. Common page/region/column
allocation lives once, under the bounded ancestor in `src/assets/css/main.scss`.
No global body lock or JavaScript viewport owner is added.

- Ordinary overflow belongs to the starter/message body, history list and live
  Documents/Sources body. These are labelled keyboard-focusable regions.
- Bounded-chat topbar inline padding is `min(2rem, 2%)`: at the narrowest
  desktop allocation (981px viewport, 480px sidebar, 344px Documents panel),
  the 157px column still fits the unchanged Documents hit target. The three-class
  shared selector outranks lazy scoped SFC padding; default non-chat padding stays
  unchanged. Geometry checks must compare whole control bounds at horizontal
  scroll origin, since native focus can pan even `overflow-x:hidden` ancestors.
- Header/composer/sidebar chrome and panel header/footer do not shrink. When
  chrome cannot fit, the local page/column/sidebar/panel scrolls as an accessibility
  escape; simultaneous visibility is not promised at impossible heights.
- Empty content uses auto block margins in an inner wrapper: fitting content
  centers, oversized content starts at the scroll origin rather than above it.
- Mode/profile menus become in-flow only in bounded chat. Input growth retains
  its 15-line (22.5em) cap; attachment, upload, send and account state owners remain
  unchanged. Markdown table/pre horizontal scrollers remain the content owners.
- The mobile shell is block, while navigation (<=767px) and documents (<=980px)
  are fixed drawers rather than desktop grid/flex allocations. Their explicit
  vh/dvh heights define that mobile allocation with a fallback and toolbar-aware
  bound. This is a static allocation rationale, not a claimed zero-height incident.
- Sources is a live DocumentsPanel tab. SourceDrawer remains unmounted; its sizing
  and isolated DOM tests are defensive only, not in-app overlay evidence.

### Proof limits and rollback

Vitest/happy-dom proves props, markup, fixtures and behavior, not CSS geometry.
Round-2 implementation evidence records disposable loopback compiled-SPA checks
with synthetic nonclinical API-boundary fixtures, wiring deletions and corrected /
mutant / restored geometry controls. Desktop zoom/touch/mobile emulation is
explicitly emulation. Actual Safari and Chromium device keyboard/rotation/toolbar
checks are operator-accepted deferrals / NOT RUN. A pre-change browser baseline
is an operator-accepted exclusion / NOT RUN; post-change measurements are not a
retrospective baseline. There is no permanent Playwright configuration/dependency.

Rollback reverses the shell prop/two opt-ins and layout/region markup/CSS changes.
It requires no data migration, persistence rewrite, backend change or deployment
operation here. Existing resizer storage/range and RouteGate lock cleanup remain
unchanged.
