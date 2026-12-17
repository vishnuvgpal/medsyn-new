# MedSyn reskin: how to build it with Slo

For the developer taking the reskin into the production doctor app (`medask_doctors_app` in sentinel). Written 17 Dec 2026.

## 1. What you are building

A design reskin of the doctor app that is live today. Same features, same APIs, new look, plus the small states a real user runs into (a wrong password message under the field, an offline banner, a 404 page, a signed-out dialog, dark mode).

- **No backend work.** Every screen uses an API production already has.
- **No new features.** Summarise, PDF, copy, attachments, credits and search already exist in production. They keep their behaviour and get the new look.

## 2. What you have

| Item | What it is for |
|---|---|
| This repository (`medsynreskin`) | The reference build: your production code with the reskin applied |
| The click-through | The same build running on sample data, so you can see every screen |
| The states page (`/states` on the click-through, `/mda/states` locally) | All 126 states, one link each. Add `&theme=dark` for dark mode |
| `REFERENCE_BUILD.md` | Every change by area, what was left as production has it, and what to confirm |
| The Figma files | The design source: design system, web app |

The first commit is production untouched (sentinel `main`, 17 Dec 2026). Everything after it is the reskin. `git diff 300d9b1 HEAD` shows every change, and `git diff 300d9b1 HEAD -- <file>` shows the change to one file.

The reference build uses your file names, class names, props, store shapes and folder layout, and follows `AGENTS.md`. It passes type check and all 726 tests, including production's own plugin and export tests.

## 3. Pages and parts that are removed or changed

Be explicit about these in the specs, so Slo does not restyle something that is going away or rebuild something that was dropped on purpose.

**Removed**

| What | In production today | In the reskin |
|---|---|---|
| Welcome page (`/welcome`, `DoctorWelcomeView`) | Shown once after a new doctor finishes the profile and access code | Removed. The doctor lands on the empty chat and sees one toast, once: "You're all set, <name>". `/welcome` redirects to the chat |
| Plan page and Payment page (`/plan`, `/payment`, `DoctorPlanView`, `DoctorPaymentView`) | In the code behind the `directSubscription` switch, which is off. No doctor can reach them. The payment form is a stand-in | Removed, with their routes, the switch and the plan card data. There is no plan or payment step today |
| Sample-question cards on the empty chat | Shown under the heading | Removed. The empty chat is the mark and "Ask a clinical question" |
| "Stored at" line in the files panel | Shown at the foot of the panel | Removed |
| Beta badge beside the logo | Shown | Removed |
| Redirect for an unknown address | Any unknown address goes to the start page | Replaced by a 404 page |

**Changed in how it is shown, not in what it does**

| What | In production today | In the reskin |
|---|---|---|
| Summary | A panel beside the chat | A dialog over the chat; full screen on a phone |
| A refused or failed file | A toast | A message inside the question box |
| Usage | A card in the menu, always visible, with a daily bar and "Resets at 12:00 AM" | A dialog opened from the account menu. Credits only; no daily bar and no reset time |
| Menu | Dark blue | Light, and folds to a strip of icons |
| Files panel | Opens by itself on a conversation | Starts closed |
| Profile in Settings | Always editable | Shown first, edited on request |
| Answer status line | The server's own text | Fixed, friendly words matched to the server's text |
| References in an answer | Plain text under a heading, like the rest of the answer | Its own grey block, smaller text |
| Accent colour | Teal tint and teal accents (Key Points, pills, selected states) | Brand blue. The teal stays in the logo and on the guideline badge |
| Chat bar on a phone | Title and buttons | Buttons only; the phone top bar has the title |

**Left in the code, not shown, not restyled**

| What | Why |
|---|---|
| `DoctorEntryView`, `DoctorsSourceDrawer`, `DoctorsStarterCardGrid`, `api/medaskDoctorsClient.ts` | Nothing uses them. Untouched |

## 4. How to use the reference build with Slo

Treat the reference build as the worked answer, and let Slo do the work in sentinel through its normal two workflows (Specification Development, then Code-Test-Review). Do not copy the folder over production in one go: production keeps moving, and the review steps are where mistakes get caught.

**Give Slo access to it.** Clone `medsynreskin` next to your sentinel checkout and name its path in each request, under Screens and references. Slo reads files and images, so it can open the reference component, its diff and a screenshot.

**What goes in a request, and what does not.** Slo finds file paths, symbols and conventions by reading the code, so the requests below carry only what it cannot find: the outcome, the rules, what is out of scope, and how to tell it is done. They name the reference build as the place to look, not a list of files to change.

**Do not bring across `src/demo`.** It is sample data for the click-through. Production does not need it. The same goes for `.env.demo`, `vercel.json` and the two `demo` scripts in `package.json`.

**Run in manual mode** for the first request, and read the context bundle before the spec is drafted. Check that Slo has picked up the reference build and has understood "restyle, do not rewrite".

## 5. The order to build in

Six requests, in this order. Each one leaves the app working and can be merged by itself. The first is the base for all the others.

| # | Request | Depends on |
|---|---|---|
| 1 | Design foundations and dark mode | none |
| 2 | App shell: menu, search, usage dialog, dialogs, toasts, error pages | 1 |
| 3 | Chat: empty chat, conversation, question box, files panel, top bar | 1, 2 |
| 4 | Summary as a dialog | 1, 3 |
| 5 | Sign-in and onboarding | 1 |
| 6 | Settings and legal pages | 1, 2 |

After request 1 the app already looks different, because production's old colour names are pointed at the new colours. Screens not yet restyled keep working.

## 6. The requests

Each block below is ready to save as `request.md` in its own numbered folder under your feature-requests root. Replace `<reference>` with the path to your clone of `medsynreskin`.

### Request 1: Design foundations and dark mode

```
## What this is
The doctor app gets one shared set of design tokens (colours, type sizes,
spacing, radii, shadows) and one set of shared styles (buttons, fields,
dialogs, menus, badges). Today colours and sizes are written into each
page. After this, a colour or button change is made in one place. The app
also gets a dark mode.

## Rules
- Token names match the Figma library. Do not rename them.
- The accent tokens (--bg-accent, --bg-accent-subtle, --text-accent,
  --border-accent and the rest) point at the blue ramp, not the teal
  ramp. Nothing in the app uses a teal fill except the logo and the
  guideline source badge.
- The old --medask-* colour names stay, pointed at the new tokens, so
  screens not yet restyled keep working.
- Dark mode is set on the html element. It follows the device by default
  and can be chosen later in Settings. The page must not flash light
  before turning dark.
- Floating surfaces (menus, dialogs, panels over the page) are lighter
  than the page in dark mode, not darker.
- The font is Inter, served by the app. The logo and favicon are MedSyn.
- No screen layout changes in this request.

## Out of scope
Restyling individual screens. Each later request does its own area.

## Done when
- The tokens and shared styles exist and the app builds and passes tests.
- Every existing screen still works and picks up the new colours.
- Switching the html element to dark turns the whole app dark with
  readable text, and to light turns it back.
- The browser tab shows the MedSyn mark and the title MedSyn.

## Open questions
None.

## Screens and references
<reference>/REFERENCE_BUILD.md, section "Look and feel".
The token and shared style files under <reference>/src/assets/css.
```

### Request 2: App shell

```
## What this is
The parts of the app that stay on screen around every page: the menu, the
search, the usage dialog, the profile menu, and the dialogs, toasts and
full-page messages. They get the new design and the states a doctor meets
when something goes wrong.

## Rules
- The menu is light, not dark blue. It has the logo, "Search chats",
  "New chat", the chat history, and the profile.
- Search, "New chat" and the history scroll together. The logo stays at
  the top; the profile stays at the bottom.
- On wide screens the menu folds to a strip of icons and remembers the
  choice on that browser. New chat and search stay reachable when folded.
- Search opens on recent chats before anything is typed. Ctrl K opens it.
- Usage moves out of the menu. The account menu gains a Usage item
  between Account settings and Log out. It opens a dialog; on a phone
  the dialog is a sheet from the bottom.
- The dialog keeps every credit field and message the usage card shows
  today (team, available credits, credits used, the no-credits notices,
  over limit, unmetered, measurement gaps).
- The "Today's usage" bar and its "Resets at" line are not shown. That
  percentage is only a count of today's questions, and plans can be
  weekly, monthly or yearly, so no reset time is stated anywhere.
- Deleting a chat asks first. There is no Undo.
- Logging out asks first.
- Offline is decided in the browser, not by the server: the browser's
  own online and offline events. While offline, a banner says so and the
  question box is switched off. When the connection returns the banner
  says "Back online" for a few seconds.
- When a request is refused with 401 and the token refresh also fails,
  a dialog says the session has ended and takes the doctor to sign in.
  Today the doctor is sent to sign in with no explanation.
- When the first call on opening the app gets no answer or a 5xx, the
  "not reachable" page shows. Today this looks the same as signed out.
- A page that does not exist shows a 404 page. A conversation that does
  not exist, a page that fails to load and an unreachable server each
  show their own full-page message.
- Toasts can carry a title, a close button, an error look and one button.
- An unknown address shows the 404 page. Today it redirects to the start
  page.
- The Plan and Payment pages, their routes and their switch are removed.

## Out of scope
Nothing beyond the rules above.

## Done when
- States C9, C11, T8, T10, S3, S4, S5, S7 and S8 on the states page match the
  reference build in light and dark, on a wide screen and on a phone.
- The usage card's existing tests pass unchanged. The card gains one
  prop that hides the daily bar; its default keeps today's behaviour.

## Open questions
None.

## Screens and references
<reference>/REFERENCE_BUILD.md, sections "Menu (sidebar)" and "Settings
and shell". Run the reference build and open the states named above.
```

### Request 3: Chat

```
## What this is
The chat itself: the empty chat, a conversation, the question box, the
files panel and the top bar, in the new design.

## Rules
- The empty chat shows the MedSyn mark and "Ask a clinical question".
  No sample-question cards.
- An answer sits in a bordered block. Key points keep their coloured
  section. The answer arrives structured from the server as it does
  today; do not change how it is parsed.
- Citation tags stay exactly as production shows them.
- The References section of an answer sits in its own grey block with a
  thin border, smaller text and no accent bar, so it reads as separate
  from Key Points and quieter than it. It is always open. The front end
  finds the section by its "References" heading; an answer without that
  heading is shown as it is. Copy and PDF are unchanged.
- Key Points keeps its tinted block and side bar, now in the brand blue.
- While an answer is prepared, the status line uses fixed, friendly words
  matched to the status messages the server sends.
- A failed answer shows Retry.
- "Jump to latest" appears when the doctor has scrolled up.
- A refused or failed file shows inside the question box with the
  server's message, not as a toast.
- The files panel starts closed. It keeps both tabs. The "Stored at"
  line is removed.
- The top bar order is Documents, the plugin actions, PDF, copy. PDF and
  copy use the export code production already has. A new conversation
  shows the title only.
- On a phone the chat's bar shows the buttons only, because the phone top
  bar already carries the title. Toasts show under the top bar, not over
  the question box.
- The question box has no usage warning. It is switched off, with "Your
  budget is used up" and a View usage link, only when credit accounting
  is enforced and the usage answer says the doctor has no credits to
  spend: available credits at or below zero, over limit, or an
  allocation that is not allocated, inactive or expired. The message
  does not say when credits return.
- All five speed modes stay.
- There is no Stop button and no answer feedback.

## Out of scope
The summary panel (request 4). Any change to the chat API or the stream.

## Done when
- States C1, C2, C3, C6 and C14 on the states page match the reference
  build in light and dark, on a wide screen and on a phone.
- Asking a question, a follow-up, attaching a file, copying and saving a
  PDF all work against the real server.

## Open questions
- The friendly status words are matched to the server's status text.
  The server writes that text freely, so a reworded message falls back
  to "Working on your answer". Is a fixed status code from the server
  wanted later? Owner: backend.
- When the server refuses a question for credits (402 or 403) while
  the box was still open, the doctor sees the ordinary failure. Does
  that refusal need its own message? Owner: product.

## Screens and references
<reference>/REFERENCE_BUILD.md, sections "Chat" and "Top bar".
```

### Request 4: Summary as a dialog

```
## What this is
The Summarise button and the clinical summary get the new design, and the
summary opens as a dialog over the chat, not as a panel beside it. Nothing
about how a summary is made, checked or downloaded changes.

## Rules
- The summary is a centred dialog on wide screens and fills the screen on
  a phone. Escape, the close button and a click outside all close it.
- The plugin's logic, wording, polling and PDF download stay as they are.
  The only markup change is the dialog wrapper around the panel.
- The safety block, the review points and the disclosure keep their
  content and order.
- In the footer, Regenerate is on the left; Copy and Download PDF are on
  the right. On a phone the three share one row.
- The dialog can be open over the files panel. The two never sit side by
  side.

## Out of scope
Any change to the summary plugin's behaviour or API.

## Done when
- State C15 (being written, ready with review points, failed, switched
  off) matches the reference build in light and dark, on a wide screen
  and on a phone.
- The plugin's existing tests pass unchanged.

## Open questions
None.

## Screens and references
<reference>/src/plugins/summary/components. `git diff 300d9b1 HEAD` on
DoctorsSummaryPanel.vue shows the wrapper and the styles.
```

### Request 5: Sign-in and onboarding

```
## What this is
Sign in, create account, forgot and reset password, the Google dialogs,
profile setup and the access code page, in the new design, with clear
messages when something is wrong.

## Rules
- A mistake in a field shows under that field, in words.
- The server already sends a code with each refusal. The screens act on
  these codes: invalid_credentials (wrong email or password),
  email_already_registered (offer sign in or reset), and for an account
  made with Google, password_login_unavailable (show the server's
  message). No new server codes.
- Access code refusals show the server's message under the field. The
  codes are access_code_not_found, expired_access_code,
  access_code_fully_redeemed, inactive_access_code and
  duplicate_email_redemption.
- An expired or used reset link shows the "link has expired" page.
- Sign-in, create account, forgot password and the access code page say
  so when the browser is offline. This is decided in the browser.
- Google sign-in behaves exactly as today.
- Profile setup is two steps.
- The Welcome page is removed. A doctor who has just finished setting up
  lands on the empty chat and sees one message, once, that leaves by
  itself: "You're all set, <name>". The old /welcome address goes to the
  chat.
- The product is called MedSyn everywhere.

## Out of scope
Email verification codes. Any change to the auth API.

## Done when
- States A1, A2, A3, A5, A6, A8, A9 and A10, and C1 "First time", match
  the reference build in light and dark, on a wide screen and on a phone.
- A new doctor can register, fill in the profile, enter an access code
  and reach the chat against the real server.

## Open questions
- A deactivated account is refused with code account_deactivated. Today
  and in the reference build it shows the server's message in the
  ordinary error line. Is a dedicated message wanted? Owner: product.

## Screens and references
<reference>/REFERENCE_BUILD.md, section "Sign-in and onboarding".
```

### Request 6: Settings and legal pages

```
## What this is
Settings (profile, appearance, subscription) and the legal pages (terms,
privacy, disclaimer), in the new design.

## Rules
- The profile is shown first and edited on request. Save is enabled only
  when something changed.
- Appearance offers light, dark and follow the device.
- Subscription shows the access the doctor has, or that there is none.
  There is no Deactivate button.
- The legal pages keep production's text. The link back says
  "Back to MedSyn".

## Out of scope
Nothing beyond the rules above.

## Done when
- States T2, T5 and T9 match the reference build in light and dark.
- Saving the profile works against the real server.

## Open questions
- The disclaimer page carries draft wording. It needs the approved text.
  Owner: Centrix.

## Screens and references
<reference>/REFERENCE_BUILD.md, section "Settings and shell".
```

## 7. States: where each one comes from

Production today has few of these states. The tables say, for each one, who decides it (the browser or the server), the exact trigger, and whether production shows it today. The server side was read from the sentinel code on 17 Dec 2026.

"Browser" means the front end decides alone and nothing is needed from the server. "Server" means the front end reacts to an answer the server already gives.

The states page marks the same thing with a dot: green reads an answer the server gives today (38), grey is front end only (61), amber depends on a specific code or message (27).

### Connection and session

| State | Decided by | Trigger | In production today |
|---|---|---|---|
| Offline banner, question box off | Browser | The browser's `offline` event, and `navigator.onLine` on load. No call to the server | No. A question fails with a generic error |
| "Back online" | Browser | The browser's `online` event. Shown for a few seconds | No |
| Offline message on sign-in, create account, forgot password, access code | Browser | The request fails before reaching the server, or `navigator.onLine` is false | No. Shows the browser's raw error text |
| Session ended dialog | Server | A request gets 401 and the token refresh also fails. The server ends a session when the refresh token runs out, not after idle time | Partly. The doctor is sent to sign in with no message |
| "MedSyn is not reachable" page | Server | The first call on opening the app gets no answer or a 5xx | No. Looks the same as signed out |
| 404 page | Browser | The address matches no route | No. Redirects to the start page |
| "Conversation no longer available" | Server | Loading a conversation is refused with `conversation_not_found` (404) | No dedicated page |
| "Something went wrong" on a conversation | Server | Loading a conversation fails for any other reason | No |
| Reload warning while an answer is being written | Browser | The doctor reloads during an answer | Yes. Restyled |

One caution on offline: the browser reports "online" when the device has a network but the network has no internet. In that case the banner does not show and the request simply fails. This is normal browser behaviour and is accepted.

### Sign-in, account and access code

| State | Decided by | Trigger | In production today |
|---|---|---|---|
| Email format, password length, passwords do not match | Browser | Checked on the form before anything is sent | Partly. Length and match exist; the email check and the message under the field are new |
| Wrong email or password | Server | 401 `invalid_credentials` | Yes, as the server's text in one error line. Now a titled alert with a reset link |
| Account uses Google sign-in | Server | 401 `password_login_unavailable`, message "This account uses Google sign-in. Please sign in with Google." | Yes, as the server's text |
| Account already exists | Server | 400 `email_already_registered` | Yes, as the server's text. Now an info box with sign in and reset links |
| Deactivated account | Server | `account_deactivated` | Yes, as the server's text. Not drawn as its own state |
| Reset link checking | Browser | While the link check is running | Yes |
| Reset link expired | Server | The link check is refused (`invalid_or_expired_password_reset_token`) | Yes. Reworded and restyled |
| Reset email sent | Server | The request succeeds | Yes. Restyled |
| Reset email could not be sent | Browser | The request did not reach the server | No |
| Google: set a password, link an account | Server | Google sign-in answers `password_required` or `link_confirmation_required` | Yes. Restyled |
| Access code not found, expired, used up, inactive, already redeemed | Server | 400 with `access_code_not_found`, `expired_access_code`, `access_code_fully_redeemed`, `inactive_access_code`, `duplicate_email_redemption`. The screen shows the server's message | Yes, in one error line. Now under the field |
| Access code service down | Server | 503 `medask_admin_unavailable` | Yes, as the server's text. Not drawn as its own state |
| Code accepted | Server | The redeem call succeeds | Partly. Goes straight on; the confirmation is new |
| Saving, signing in, checking (busy buttons) | Browser | While a request is running | Partly |

### Chat

| State | Decided by | Trigger | In production today |
|---|---|---|---|
| Status line while an answer is prepared | Server | Status text on the answer stream, mapped to fixed words in `lib/doctorsStatusWords.ts`. Unknown text shows "Working on your answer" | Yes, as the server's raw text |
| "Reading attached documents" | Server | The same stream, when files are attached | Yes |
| Answer failed, with Retry | Server | The saved answer has status `failed`. Retry asks the same question again | Partly. The note exists; Retry is new |
| Answer interrupted | Server | The saved answer has status `interrupted` | Yes. Kept, restyled, not on the states page |
| Non-medical question | Server | The server sends its fixed reply as a normal answer. The screen cannot tell it apart | Yes |
| Answer with a table or a diagram | Server | Markdown table, or a mermaid block | Yes. Restyled |
| Jump to latest | Browser | The doctor has scrolled up in a long conversation | No |
| First-time toast "You're all set" | Browser | Once, on the first chat after setup | No. Replaces the Welcome page |
| Speed mode menu | Browser | The doctor opens the menu. The five modes are production's | Yes. Restyled |

### Files

| State | Decided by | Trigger | In production today |
|---|---|---|---|
| File too large (50 MB) | Browser first, server again | Checked before upload; the server also refuses with `document_too_large` | Yes, as a toast. Now in the question box |
| Wrong file type | Browser first, server again | Checked before upload; the server refuses with `unsupported_document_type` or `legacy_document_type` (.doc) | Yes, as a toast. Now in the question box |
| Scanned PDF too long | Server | 422 `scanned_pdf_too_large`, message "The scanned PDF exceeds the supported page or image-size limit" | Yes, as a toast |
| Upload failed | Server | Any other upload refusal. The screen shows the server's message | Yes, as a toast |
| Uploading, with progress | Browser | While the upload runs. Send is held back until it ends | Yes. Restyled |
| Drag a file over the question box | Browser | Drag events | Yes. Restyled |
| Files panel: empty, list, sources | Server | The conversation's documents and cited sources | Yes. Restyled |

### Menu, search, usage and budget

| State | Decided by | Trigger | In production today |
|---|---|---|---|
| History loading, history empty | Browser | Before the list arrives; when it arrives empty | No. Nothing is shown |
| Menu folded to icons | Browser | The doctor's choice, remembered on that browser | No |
| Rename, delete with confirm | Server | The existing rename and delete calls | Yes. Restyled |
| Log out confirm | Browser | Before the existing log out call | No. Logs out at once |
| Search: recent chats, results, none | Server | The existing search call | Partly. Recent chats before typing is new |
| Search: searching | Browser | While the search call runs | No |
| Usage dialog: team, credits, unmetered, not allocated, inactive, expired, over limit, measurement gaps | Server | Fields of the usage answer (`allocation_state`, `available_allocation_credits`, `is_over_limit` and the rest). Opened from the account menu | Partly. The same figures sit in a card in the menu |
| "Today's usage" bar and "Resets at 12:00 AM" | Server | A count of today's questions out of 100, reset at midnight UTC. The server does not act on it, and the reset label is fixed text | Yes. Not shown in the reskin |
| Budget used up (question box off) | Server | Credit accounting is enforced and the usage answer shows no credits to spend. The server refuses the next question with 402 `insufficient_credits` | No. The doctor sees the server's text after asking |
| No budget available (question box off) | Server | Allocation state is `not_allocated`, `inactive_subscription` or `expired`. The server refuses with 403 `no_active_credit_allocation` | No |
| Summarise button hidden | Server | The bootstrap answer says the summary plugin is off | Yes |
| Summary: being written, ready, failed | Server | The summary's status from the plugin | Yes. Now in a dialog |

### Settings

| State | Decided by | Trigger | In production today |
|---|---|---|---|
| Profile: view, edit, field errors, saving, saved | Browser for the checks, server for the save | The existing profile save | Partly. View-then-edit and field errors are new |
| Appearance: light, dark, follow the device | Browser | Saved on that browser. The server does not store it | No |
| Subscription: active, none | Server | The access grant in the bootstrap answer | Yes. Restyled |
| Legal pages | Browser | Static pages | Yes. Restyled |

## 8. Decisions to take before building

These came out of reading the server code. Each one changes what gets built.

1. **A question refused for credits while the box was open.** The box follows the usage answer. If credits run out between two refreshes, the server still refuses with 402 or 403 and the doctor sees the ordinary failure. Decide whether that refusal needs its own message.
2. **When credits return.** The usage answer does not carry the plan, its period or its end date, so the screen cannot say when the budget refills. Showing that would need a small addition to the usage answer on the server.
3. **Status words.** The friendly words depend on matching the server's free text. It works today and fails safe. A fixed status code on the stream would make it reliable. Not needed for the reskin.
4. **Offline banner on a phone.** It sits over the Documents and Summarise row while it shows. Accept it, or move it into the page so it pushes the content down.
5. **Deactivated account and access code service down.** Both show the server's text in the ordinary error line. Decide whether either needs its own message.
6. **Disclaimer page.** It carries draft wording and needs the approved text.

## 9. Checking your work

- Open the same state in your build and in the click-through, side by side, in light and dark, wide and phone width.
- The reference build's tests show which existing specs had to change and why (`REFERENCE_BUILD.md`, "Tests changed, and why"). Expect the same specs to need the same change.
- Production's plugin, export and usage card tests should pass without edits. If one fails, the restyle has touched behaviour.
