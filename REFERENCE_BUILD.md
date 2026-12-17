# MedSyn doctor app: reskin reference build, with the patient layer

This is the production doctor app (`medask_doctors_app`, sentinel `main` as downloaded on 17 Dec 2026, version 0.3.1) with the new design applied and the extra states added, plus the patient layer on top. Apart from the patient layer it is the same build as `medsynreskin`: same looks, same states, same decisions.

It is a reference: it shows what each screen and state should look like, and how the change fits the existing code. It is not a branch to merge as it stands.

Three rules were followed.

1. **No new server work outside the patient layer.** Every other screen talks to an API that production already has. The patient screens are the exception: their server side is not built, and the paths they call are this build's working assumption (see "To confirm before building").
2. **Same code shape as production.** Same file names, class names, ids, props, store shapes and folder layout. New files follow the same naming.
3. **Features follow production; looks follow the design.** Where production already has a feature (Summarise, PDF, copy, credits), its logic and markup are kept and only its styles change.

## Read the history

This repository replaces the 4 Dec build in place. The commit "Rebuilt on current production and the 17 Dec reskin" moves it onto production as of 17 Dec and brings in everything decided that day: Summarise as production's pop-up, Usage in the account menu, the grey References block, brand blue in place of teal, and the Plan and Payment pages removed.

## Run it

Use pnpm (11.9.0). npm install fails on this project.

| What | Command |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| See every state on sample data, no server needed | `pnpm demo`, then open `/mda/states` |
| Tests | `pnpm test` (67 files, 726 tests) |
| Type check and production build | `pnpm build` |

`/mda/states` lists 126 states with a link to each. Add `&theme=dark` to any link for dark mode.

## How sample data works

Everything for it is in `src/demo/` and loads only when `VITE_MEDASK_DOCTORS_DEMO=true` (`.env.demo`). It replaces `fetch`, `XMLHttpRequest` and Google sign-in with stand-ins that answer in the server's own `{ data, errors }` shape. Screens, stores and the API client do not know it is there, and the production build contains none of it. Each state is reached through the screen's real logic (a server answer, a form step), never through a review switch in product code.

Do not copy `src/demo` into production. It is only for looking at states.

## What each state needs from the server

The states page marks every state as one of three kinds. The lists live at the bottom of `src/demo/demoScenarios.ts`.

| Kind | Count | Meaning |
|---|---|---|
| Reads today's API | 43 | The screen shows an answer the server already gives |
| Front end only | 61 | Nothing is needed from the server |
| Check with the server | 77 | The state depends on a particular code or message. Hover the state for what to confirm |

The "check" states, grouped. The codes below were read from the server code on 17 Dec 2026. Fifty of the 77 are the patient screens, which all wait on the patient server work.

- **Sign-in and account codes:** `invalid_credentials`, `password_login_unavailable` (account made with Google), `email_already_registered`, `invalid_or_expired_password_reset_token`, a failed reset-email request.
- **Access code codes:** `access_code_not_found`, `expired_access_code`, `access_code_fully_redeemed`, `inactive_access_code`, `duplicate_email_redemption`.
- **Answer stream:** the friendly status words are matched to the status messages the stream sends (`lib/doctorsStatusWords.ts`); the failed answer with Retry; the non-medical reply.
- **Uploads:** the refusal message shown in the question box, including `scanned_pdf_too_large`.
- **Budget used up:** the question box is switched off when credit accounting is enforced and the usage answer says the doctor has no credits to spend. The server refuses the next question with `insufficient_credits` or `no_active_credit_allocation`.
- **Summary:** the failed summary, and the plugin being switched off.
- **Errors:** conversation not found (`conversation_not_found`, 404), conversation failed to load, server unavailable, session ended (401 after a failed refresh), no access grant.

## What changed, by area

**Look and feel (all screens)**
- `src/assets/css/tokens.css`: design tokens, light and dark. Names match the Figma library. `main.scss` maps production's old `--medask-*` names to them, so untouched code follows the new colours.
- `_doctors-mixins.scss`: shared buttons, fields, dialogs, menus, badges and type sizes. Used inside each component's scoped styles.
- `_doctors-entry.scss`, `_doctors-dialog.scss`: shared pieces for sign-in forms and the Google dialogs.
- Dark mode: `<html data-theme>`, `lib/medaskDoctorsAppearance.ts`, and a small script in `index.html` so the page does not flash. Chosen in Settings. Floating surfaces (menus, dialogs, search, panels on a phone, toasts) use `m.raised-surface`; the sidebar and grey pages use `m.on-grey-surface`.
- New shared components: `DoctorsAlert`, `DoctorsFieldError`, `DoctorsSpinner`, `DoctorsLogo`, `DoctorsFullPageMessage`, `DoctorsConnectionBanner`, `DoctorsSessionExpiredDialog`.
- Accent colour: the accent tokens point at the brand blue ramp, not teal (changed 17 Dec 2026 on client feedback). Teal remains in the logo and on the guideline source badge. The Figma library still has the teal values and needs the same change.
- Font: Inter, served from `public/fonts`. Favicon: the MedSyn mark.

**Sign-in and onboarding**
- Field-level errors under each field (`lib/doctorsFormValidation.ts`).
- Wrong-password, already-registered and access code refusals shown from the server's codes.
- An offline message on sign-in.
- Profile in two steps.
- The Welcome page is gone. A doctor who has just finished setting up lands on the empty chat and sees one toast, once: "You're all set, Dr. Priya Sharma". `/welcome` redirects to the chat.

**Menu (sidebar)**
- Light menu: logo, "Search chats", "New chat", then the chat history and the profile. Usage is no longer in the menu.
- Search, "New chat" and the history scroll together as one panel.
- The menu folds to a strip of icons on wide screens (`isSidebarCollapsed` in the UI store, remembered on the browser). The chat widens when it is folded.
- Loading and empty history states. Rename and delete from the row menu, with a confirm before delete.

**Chat**
- The empty chat is the MedSyn mark and "Ask a clinical question". No sample-question cards.
- Each answer sits in a bordered block, with the coloured Key Points section.
- References sit in their own grey block (`.medask-prose-references`). `composables/useMarkdown.ts` wraps the section that starts at the "References" heading; the styles are in `main.scss`.
- Friendly status words while an answer is prepared.
- Retry on a failed answer. "Jump to latest" when scrolled up.
- Refused and failed files show inside the question box, not as a toast.
- The files panel starts closed. The "Stored at" footer is removed.
- Search opens on recent chats.

**Top bar: Documents, Summarise, PDF, copy**
- The order is Documents, the plugin's Summarise button, PDF, then the copy icon.
- PDF and copy use production's own code: `lib/conversationExport.ts` and `composables/usePrintDocument.ts`. Nothing new.
- A new conversation shows the title only (`hideActions`).
- On a phone the bar shows the buttons only. See "Phone layout".

**Summarise (production's plugin, shown as a dialog)**
- `src/plugins` keeps production's logic: the registry, the slot, the store, the polling, the review points, the safety list and the server-made PDF.
- The summary opens as a dialog over the chat, not as a side panel. On a phone it fills the screen. This is the one place the plugin's markup changed: `DoctorsSummaryPanel` gains a backdrop around the panel, `role="dialog"`, and closes on Escape or a click outside. Its content, wording, props and events are the same.
- The `<style>` blocks of `SummariseAction`, `DoctorsSummaryPanel`, `DoctorsSummarySection` and `DoctorsSummaryFooter` use the tokens. In the footer, Regenerate sits on the left, Copy and Download PDF on the right.
- Because it is a dialog, it can never sit beside the open files panel and squeeze the chat.

**Phone layout**
- The chat's own bar shows only the buttons on a phone (Documents, Summarise, PDF, copy). The title is already in the phone top bar, so it is not repeated. A new or failed conversation shows no second bar.
- Toasts show under the top bar on a phone, so they never cover the question box.
- A long placeholder in the question box is cut to one line.

**Usage (moved out of the menu, into a dialog)**
- The account menu has a new item, Usage, between Account settings and Log out. It opens `DoctorsUsageDialog`: a small dialog on wide screens, a sheet from the bottom on a phone.
- The dialog shows production's usage card with its script unchanged: team, available credits, credits used, the unmetered note, the three "no credits" notices, over limit, and the measurement gaps.
- The card has one new prop, `showDailyUsage`. The dialog passes `false`, so the "Today's usage" bar and its "Resets at" line are not shown. The percentage is only a count of today's questions out of 100, and the reset line would be read as a statement about the doctor's plan.
- The question box no longer has a percentage warning or a percentage lock. It is switched off, with "Your budget is used up" and a View usage link, only when the usage answer says the doctor has no credits to spend. It makes no statement about when credits return, because plans are weekly, monthly or yearly and the usage answer does not carry the period end.

**Settings and shell**
- One profile form: view first, then edit. Save is enabled only when something changed.
- Appearance (light, dark, follow the device).
- Log out asks first.
- 404 page, offline banner, signed-out dialog, server-unavailable page.
- Toasts can carry a title, a close button, an error tone and one action button.
- Legal pages (terms, privacy, disclaimer) on the tokens.

## Changes in `src/api`

`medaskDoctorsApiClient.ts` gains `onSessionExpired(listener)`. It tells the app when a request was refused and the refresh also failed, so the signed-out dialog can show. No existing path was added or changed.

It also gains a `patients` block. Those paths do not exist on the server yet.

## The patient layer

Behind `patientManagement`, as in production. With the switch off, the Patients section is left out of the menu and nothing else moves.

- **Menu.** Two sections, Patients and Evidence. Patients lists the 5 most recently opened patients (3 on a phone), never chats. Evidence lists evidence chats, never a patient chat. Each section folds from its name and has its own search.
- **Patient pop-up** (`patients/DoctorsPatientSheet.vue`): that patient's chats, "Open record", "New chat" and "Transcribe".
- **Views:** `DoctorsPatientsView`, `DoctorPatientNewView`, `DoctorPatientDetailView`, `DoctorPatientChatView`. They replace production's four placeholder views.
- **Code:** `types/medaskDoctorsPatients.ts`, `stores/medaskDoctorsPatients.ts`, `stores/medaskDoctorsTranscribe.ts`, `lib/doctorsPatientForm.ts`, components in `components/medask-doctors/patients/`.
- **Patient chat.** An ordinary conversation. It reuses `DoctorsMessageList`, `DoctorsComposer` and `DoctorsStreamingIndicator`, and adds the patient band above the question box and the context panel.
- **Summarise, PDF and copy in a patient chat** are the same as in the evidence chat: the top bar uses the plugin slots (`conversation-actions`, `conversation-panel`), `conversationExport` and `usePrintDocument`. There is no separate summary dialog for patients. On a phone the actions sit in a row under the top bar, as in the evidence chat.
- **Usage** is the same pop-up from the account menu, and the question box in a patient chat locks the same way when credits are spent.

## Production code left as it is

- **Not used anywhere, untouched:** `DoctorEntryView`, `DoctorsSourceDrawer`, `DoctorsStarterCardGrid`, `api/medaskDoctorsClient.ts`.
- **Removed:** `DoctorWelcomeView` and its feature list; the Plan and Payment pages (`DoctorPlanView`, `DoctorPaymentView`), their routes, the `directSubscription` switch and the plan card data; and the unused `public/vite.svg`.

## To confirm before building

1. **A question refused while the box was open.** The box follows the usage answer. If credits run out between two refreshes, the server still refuses with 402 or 403 and the doctor sees the ordinary failure. Decide whether that refusal needs its own message.
2. **Disclaimer page.** `/disclaimer` carries draft wording from the design. It needs the approved text.
3. **Signed-out dialog.** The server ends a session when its refresh token runs out, not after a period without activity. The dialog says "Your session has ended".
4. **Speed modes.** All five of production's modes are kept.
5. **Patient server paths.** The `patients` block uses paths this build made up: `/patients`, `/patients/:id`, `/patients/:id/reports` (and `/:report_id`, `/:report_id/file`), `/patients/:id/visits`, `/patients/:id/chats`, `/patients/:id/transcriptions`. The response shapes are the types in `types/medaskDoctorsPatients.ts`. Change both to match what the server provides.
6. **Patient chats in the menu.** `DoctorsConversationSummary` already has `is_patient_scoped` and `patient_id`, but the server does not send them, so the menu also asks the patients store which chats belong to a patient. Once the server sends the field, that second check can go.
7. **Text while recording.** The recording panel shows text only if the server sends it while listening. With a transcribe-after-stop call it stays on "Listening…".
8. **Main and other conditions.** The forms send one list. The record shows some as main and the rest as other; the sample server treats the first three as main.
9. **Summary of a patient chat.** The summary comes from production's summary plugin, which works from the conversation. Whether it should also draw on the patient's record is a server decision. The sample summary shown is the same canned text as in the evidence chat.

## Not in this build

- Answer feedback (thumbs up or down).
- A Stop button for an answer.
- Show and Hide on the Google password dialogs.

## Tests changed, and why

Existing specs were changed only where they pinned the old look or old copy.

| Spec | Reason |
|---|---|
| `DoctorsBrandingLayouts` | No beta badge; logo through `DoctorsLogo`; token colours |
| `GoogleSignInDialogs` | Copy says MedSyn |
| `DoctorsSidebar` | Scrollbar colours now from tokens |
| `DoctorsChatTopBar` | Button height 36px; PDF now sits before the copy icon |
| `DoctorsComposer` | A refused file shows in the question box, not as a toast |
| `DoctorChatEmptyView`, `DoctorsConversationHistoryFlow` | Starter cards removed from the empty chat |
| `DoctorsStreamingIndicator` | Friendly status words |
| `DoctorsDocumentsPanel` | "Stored at" footer removed |
| `medaskDoctorsChat`, `DoctorChatActiveView`, `DoctorsChatLayout` | Files panel starts closed |
| `DoctorLegalViews` | "Back to MedSyn" |
| `medaskDoctorsUi`, `medaskDoctorsAuth` | New: toast with a button; expired session; server down |

New specs: `DoctorsSidebarFolding`, `DoctorsAllSetToast`, `stores/medaskDoctorsPatients`, `stores/medaskDoctorsTranscribe`, `lib/doctorsPatientForm`, `views/DoctorPatientViews`. Production's plugin and export specs are unchanged and pass.

Behaviour rules that specs pin in the stylesheets (thin scrollbars, forced-colours, reduced motion, short-height layouts, the mobile menu layer) were kept and only recoloured.
