# Sample-data mode

This folder is only for reviewing screens without a server. It is not part of the product.

- Switch it on with `VITE_MEDASK_DOCTORS_DEMO=true` (see `.env.demo`). `pnpm demo` runs it; `pnpm build:demo` builds it.
- `demoBackend.ts` answers the app's own server calls with sample data. The app's
  screens, stores and API client are unchanged: they believe they are talking to the real server.
- `demoScenarios.ts` lists every state. Each one says who is signed in, how the
  sample server should answer, and which form steps to play so the state is on screen.
- `/mda/states` lists every state with a link.

Nothing under `src/components`, `src/views`, `src/stores` or `src/api` reads from this folder.
