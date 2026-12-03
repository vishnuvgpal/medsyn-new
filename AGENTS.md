# AGENTS.md — MedAsk Doctors App

Standalone Vue 3 / TypeScript application under `sentinel/medask_doctors_app/`.

Follow the same frontend conventions as `web/`:
- `<script setup lang="ts">`
- explicit types on refs, computeds, and function signatures
- Pinia setup stores only
- `@/` imports
- scoped SCSS
- Vitest for component/store/router tests

Primary goal of this app:
- port the MedAsk doctors reference app as its own application
- keep all code isolated from `web/`
- preserve reference route/copy/interaction parity for onboarding and chat shell
