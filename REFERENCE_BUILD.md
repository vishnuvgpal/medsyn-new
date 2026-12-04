# MedSyn doctor app: reference build

This is the production doctor app (`medask_doctors_app`, main, 0.3.1) with the new design applied, the additional states added and the patient screens built. It is a reference: it shows what each screen and state should look like and how it fits the existing code. It is not a branch to merge as it stands.

Same file names, class names, ids, props and store shapes as production. The first commit in this folder's history is production untouched, so `git diff <first commit> HEAD` shows every change.

## Run it

Use pnpm (11.9.0). npm install fails on this project.

| What | Command |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| See every state on sample data, no server needed | `pnpm demo`, then open `/mda/states` |
| Tests | `pnpm test` (65 files, 694 tests) |
| Type check and production build | `pnpm build` |

`/mda/states` lists 176 states with a link to each. Add `&theme=dark` to any link for dark mode.

## How sample data works

Everything for it is in `src/demo/` and is loaded only when `VITE_MEDASK_DOCTORS_DEMO=true` (`.env.demo`). It replaces `fetch`, `XMLHttpRequest`, Google sign-in and the microphone with stand-ins that answer in the server's own `{ data, errors }` shape. Screens, stores and the API client do not know it is there, and the production build contains none of it. Each state is reached through the screen's real logic (a server answer, a form step), never through a review switch in product code.

## What changed, by area

**Look and feel (all screens)**
- `src/assets/css/tokens.css`: design tokens. `main.scss` maps the old `--medask-*` names to them.
- `_doctors-mixins.scss`: shared buttons, fields, dialogs, type sizes. Used inside each component's scoped styles.
- `_doctors-entry.scss`, `_doctors-dialog.scss`, `_doctors-page.scss`, `_doctors-patient-form.scss`: shared pieces for sign-in forms, Google dialogs, full pages and patient forms.
- Dark mode: `<html data-theme>`, `lib/medaskDoctorsAppearance.ts`, a small script in `index.html` so the page does not flash. Chosen in Settings.
- New shared components: `DoctorsAlert`, `DoctorsFieldError`, `DoctorsSpinner`, `DoctorsLogo`, `DoctorsFullPageMessage`, `DoctorsConnectionBanner`, `DoctorsSessionExpiredDialog`.

**Sign-in and onboarding**: field-level errors, wrong-password and already-registered messages from the server's codes, offline message, access code refusals shown under the field, two-step profile.

**Chat**: empty chat is the question alone; documents panel starts closed; friendly status words while an answer is prepared (`lib/doctorsStatusWords.ts`); Retry on a failed answer; refused and failed files shown inside the question box; "Jump to latest"; search shows recent chats; loading and empty history.

**Settings and shell**: one profile form with Save enabled only when something changed; appearance; log out asks first; 404 page; offline banner; signed-out dialog; server-unavailable page; error toast with a button.

**Navigation: Patients and Evidence (3 Dec)**
- The menu has two sections that look the same on every screen. Patients lists recent patients (5 on wide screens, 3 on a phone), never chats. Evidence lists evidence chats, never a patient chat. No filled button in the menu.
- Picking a patient opens the patient pop-up (`patients/DoctorsPatientSheet.vue`): that patient's chats, "Open record", and "New chat for this patient". State lives in the UI store (`patientSheetPatientId`).
- Search has a mode (`searchMode` in the UI store). "Search patients" looks through the doctor's own patients by name or condition and opens the pop-up. "Search evidence" calls the server search and keeps evidence chats only. Ctrl K opens the evidence search.
- A patient chat shows the patient's name chip before the title, taken from the patient record, not from the chat title.
- With `patientManagement` off, the Patients section is left out and nothing else moves.
- Each answer sits in a bordered block, as in production.
- Signed-in screens are fetched ahead of time once the app is idle (`router/index.ts`), so the first click on a screen does not wait on the network.

**Dark mode surfaces (4 Dec)**
- New tokens in `tokens.css`: `--bg-raised`, `--bg-raised-hover`, `--border-raised`, `--border-raised-subtle`, `--bg-card`, `--border-card`, with dark greys `--n-725`, `--n-750`, `--n-850`, `--n-875`. In light mode each equals an existing value, so light mode does not change (checked on every state). The same tokens are in the Figma library. `tokens.json` in the React app needs them too.
- `m.raised-surface` (in `_doctors-mixins.scss`) is used by everything that floats: menus, dialogs, the search, the patient pop-up, the context and transcribe panels, Summarise, toasts. Inside it, `--bg-primary` and the hover and border tokens point at the raised ones, so the component's own rules need no change. `m.menu-panel` and `m.dialog-panel` include it.
- `m.on-grey-surface` is used by the sidebar and the grey pages (patients, record, settings, onboarding, full-page messages). Cards, rows and buttons on them use `--bg-card`, which in dark mode is lighter than the grey instead of darker.
- The answer block and the chat top bar buttons use `--border-card`.
- Dark mode buttons (4 Dec): filled buttons use blue 100 (hover blue 50) with dark text, so the main action is the brightest thing on screen. Outlined Transcribe uses new tokens `--button-accent-border` (teal 200) and `--button-accent-fg` (teal 100); in light mode they equal the accent border and text, so light mode is unchanged. Destructive red is unchanged.
- Dark mode text and patient tabs (4 Dec): dark `--text-secondary` is now grey 200 and `--text-tertiary` grey 300, so labels and subtitles read more clearly; `--text-quaternary` stays grey 400 for dates and meta text. Patient record tabs use new tokens `--tab-fg`, `--tab-fg-active`, `--tab-border-active`, `--tab-count-bg-active`, `--tab-count-border-active`, `--tab-count-fg-active`. In dark mode the active tab is near-white with a light blue underline and a light blue tinted count. In light mode each tab token equals the old value, so light mode is unchanged (checked on every state). Same variables in the Figma library under Components/Tabs.
- First-time message (4 Dec): the production Welcome page is gone. A doctor who has just finished setting up (profile done and access granted, in `saveProfile` or `redeemAccessCode`) lands on the empty chat, which shows one toast: "You're all set, Dr. Priya Sharma" and "Your MedSyn account is ready. Ask your first clinical question to get started." It leaves after 6 seconds or with its close button, and shows only once (`takeNewlySetUp` in the auth store, kept in session storage). The toast host now takes an optional `title` and close button; on a phone a toast with a title sits under the top bar so it does not cover the question box. `/welcome` redirects to the new chat. State: `c1-first-time`.
- Legal pages (4 Dec): moved from the old `--medask-*` names onto the tokens. Light mode unchanged; in dark mode "Back to MedSyn" now uses the link colour like other links.

**Menu scroll (3 Dec, night)**
- Both menu sections and the chat history scroll together in `.doctors-sidebar-scroll`, as in Claude. The logo stays at the top; usage and the profile stay at the bottom. The chat history no longer scrolls on its own.

**Recent patients and the empty chat line (3 Dec, night)**
- The Patients section lists the 5 most recently opened patients (3 on a phone) under a "Recent" label. It never grows or scrolls; every other patient is reached through "See all" or "Search patients". The state "More patients than the menu shows" has 12 patients to show the cap. "Most recently opened" needs the server to send the list in that order.
- The empty evidence chat reads "Ask a clinical question" with the MedSyn mark before it. The empty patient chat ("Ask about this patient") has the same mark.

**Menu folding, tab icon, Transcribe placement (3 Dec, night)**
- "Patients" and "Evidence" fold their lists (patient rows, chat history) from the section name. Search and the "New" rows never fold. The button by the logo collapses the menu to a strip of icons (wide screens only); the conversation and question box then widen to 1120px. All three choices are remembered on the browser (UI store, localStorage).
- Tab icon is the MedSyn mark (`public/favicon.svg`), tab title "MedSyn".
- Transcribe is a full-size action next to New chat: in the patient pop-up footer ("Transcribe", outlined, beside the filled "New chat"; the pop-up closes and the recording panel opens) and under the name on the patient record. "New patient chat" moved from the record header to that row, so the record's phone top bar no longer has its own Chat button.

**Chat top bars, Summarise and PDF (3 Dec, evening)**
- Summarise is back on the chat top bar (evidence and patient chats), behind the existing `summarise` switch, which is on in the sample build only. `chat/DoctorsSummariseDialog.vue` has one summary only: opening it starts the summary straight away (no formats, no translation), then shows it with Regenerate, Copy and PDF. States: being written, summary, could not be written. The server call (`summaries.create`) is a working assumption and has not been matched to the summary work on the server.
- "PDF" on the chat top bar saves the conversation through the browser's print dialog (`lib/printAsPdf.ts` and the print rules at the end of `main.scss`). No server call. It prints in the light theme, without buttons or follow-up links. The same route saves a note or blog summary.
- No back arrow in the chat top bars: the menu is always there, and in a patient chat the name chip opens the record. A patient chat's top bar has "New chat", which starts another chat about the same patient.
- Patient context panel: "View note" and a report open over the chat (`patients/DoctorsPatientNoteDialog.vue`, the existing report viewer). The doctor is not taken to the patient's record. "Edit patient" still goes to the record.
- The "New patient" and "New evidence chat" rows in the menu are outlined with a filled plus, so they read as the main action of their section. Still no filled button in the menu.
- Not done on phones yet: Summarise and PDF in a patient chat (the phone bar has Copy and New chat only).

**Patients (behind `patientManagement`, as before)**
- `types/medaskDoctorsPatients.ts`, `stores/medaskDoctorsPatients.ts`, `stores/medaskDoctorsTranscribe.ts`, `lib/doctorsPatientForm.ts`.
- Views: `DoctorsPatientsView`, `DoctorPatientNewView`, `DoctorPatientDetailView`, `DoctorPatientChatView`.
- Components in `components/medask-doctors/patients/`.
- The patient chat is an ordinary conversation. It reuses `DoctorsMessageList`, `DoctorsComposer` and `DoctorsStreamingIndicator`, and adds a band above the question box and a panel listing what the answer is based on.

## Provisional: decide before building

1. **Patient server paths.** The `patients` block in `api/medaskDoctorsApiClient.ts` uses paths this build made up: `/patients`, `/patients/:id`, `/patients/:id/reports` (and `/:report_id`, `/:report_id/file`), `/patients/:id/visits`, `/patients/:id/chats`, `/patients/:id/transcriptions`. The response shapes are the types in `types/medaskDoctorsPatients.ts`. Change both to match what the server provides.
2. **Patient chats in the menu.** `DoctorsConversationSummary` already has `is_patient_scoped` and `patient_id`, but the server does not send them, so the menu also asks the patients store which chats belong to a patient. Once the server sends the field, that second check can go.
3. **Text while recording.** The recording panel shows text only if the server sends it while listening (`liveText` in the transcribe store). With a transcribe-after-stop call it stays on "Listening…". Sample data shows text.
4. **Main and other conditions.** The forms send one list. The record shows some as main and the rest as other; the sample server treats the first three as main.
5. **Usage limits.** The four limit states use placeholder thresholds (75 and 100 percent of `usage.used_percentage`). They wait on the limits work.
6. **Disclaimer page.** `/disclaimer` carries draft wording from the design. It needs the approved text.
7. **Signed-out dialog wording** says "after a period without activity". Check it against the server's session rule.

## Production screens not carried over

These came from production and were not reskinned. They are not in the designs.

- **Welcome** (`DoctorWelcomeView`): removed. Replaced by the first-time toast above. Its feature list (`DOCTOR_WELCOME_FEATURES`, `DoctorWelcomeFeature`) is removed with it.
- **Plan and Payment** (`DoctorPlanView`, `DoctorPaymentView`): left as production had them. They only exist when `directSubscription` is on, which it is not. They still use the old colours and break in dark mode, so they need designing before that switch is turned on. Payment now goes to the new chat instead of Welcome.
- **Not used anywhere, left untouched:** `DoctorEntryView`, `DoctorsSourceDrawer`, and `DoctorsStarterCardGrid` (the empty chat no longer shows starter cards). `api/medaskDoctorsClient.ts` is also not imported by anything.

Apart from these, every screen uses `tokens.css` and `_doctors-mixins.scss`, so a colour or button change is made in one place.

## Not in this build

- The phone keyboard mock from the design (a browser cannot show it).
- Show and Hide on the Google password dialogs.

## Tests changed, and why

Existing specs were changed only where they pinned the old look or old copy:

| Spec | Reason |
|---|---|
| `DoctorsBrandingLayouts` | No beta badge; logo through `DoctorsLogo`; token colours |
| `GoogleSignInDialogs` | Copy says MedSyn |
| `DoctorsSidebar` | Scrollbar colours now from tokens |
| `DoctorsChatTopBar` | Button height 36px |
| `DoctorsComposer` | A refused file shows in the question box, not as a toast |
| `DoctorChatEmptyView`, `DoctorsConversationHistoryFlow` | Starter cards removed from the empty chat |
| `DoctorsStreamingIndicator` | Friendly status words |
| `DoctorsDocumentsPanel` | "Stored at" footer removed |
| `medaskDoctorsChat`, `DoctorChatActiveView`, `DoctorsChatLayout` | Documents panel starts closed; new patient page has no menu; patient chat uses the bounded shell |
| `DoctorLegalViews` | "Back to MedSyn" |
| `medaskDoctorsUi`, `medaskDoctorsAuth` | New: toast with a button; expired session; server down |

New specs: `stores/medaskDoctorsPatients`, `stores/medaskDoctorsTranscribe`, `lib/doctorsPatientForm`, `views/DoctorPatientViews`.

Behaviour rules that specs pin in the stylesheets (thin scrollbars, forced-colours, reduced motion, short-height layouts, the mobile menu layer) were kept and only recoloured.
