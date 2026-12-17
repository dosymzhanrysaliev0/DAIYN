# DAIYN project map

Use this map with [CHECKPOINT.md](CHECKPOINT.md), [MASTER_PLAN.md](MASTER_PLAN.md), and [TASK_QUEUE.md](TASK_QUEUE.md). Open only the relevant paths and their tests; this is not a substitute for reading task-specific code.

| Area | Main files | Dependencies / boundary | Tests and checks |
| --- | --- | --- | --- |
| Student app and navigation | `site/index.html`, `site/app.js`, `site/styles.css` | Static browser app; `app.js` uses `site/core.js`, `site/progress-store.js`, and `site/library-content.js` | `test/core.test.js`, `test/browser.mjs`, `npm run lint`, `npm run build` |
| MEJE brand and shared design system | `site/index.html`, `site/app.js`, `site/styles.css`, `site/design-system.css`, `site/theme.js`, `site/manifest.webmanifest`, `site/meje-icon.svg`, `site/favicon.svg` | Shared static UI tokens and local theme preference; IndexedDB/localStorage keys and exam logic remain unchanged | `test/browser.mjs`, `npm run check:changed`, `npm run check:full` |
| Local account prototype and personal cabinet | `site/app.js`, `site/progress-store.js`, `site/styles.css`, `site/index.html`, `site/sw.js` | Profile dashboard derives saved attempts, study minutes, tasks and goals from local progress; auth remains a development/private-preview UI prototype with no provider or remote account | `test/browser.mjs` (account, profile, history, schedule, mobile and theme flows), `npm run check:changed` |
| Question banks and exam rules | `site/data/manifest.json`, `site/data/exam-config.json`, `site/data/questions/*.json`, `site/core.js`, `schemas/question.schema.json` | One JSON bank per subject; `core.js` selects, scores, checks 20-question variants, and builds approved-only public exams or source-verified Private Preview exams | `test/core.test.js`, `scripts/validate.mjs`, `npm run validate`, `npm run check:build` |
| Local progress and import/export | `site/progress-store.js`, `site/app.js` | IndexedDB on-device, bounded and validated import, localStorage fallback; no server sync | `test/core.test.js`, `test/browser.mjs` |
| Library and history | `site/library-content.js`, `site/data/history-events.json`, `site/app.js` | Static content and locally executed practice; 48 additional three-per-subject summaries, expanded topic flashcards, reader progress and subject-test links; not completed-test history | `test/core.test.js`, browser tests |
| Theme and offline behavior | `site/theme.js`, `site/sw.js`, `site/styles.css` | Theme preference is local; service worker caches same-origin static resources | `test/core.test.js`, `test/browser.mjs`, `npm run check:build` |
| Static builds and local preview | `scripts/build.mjs`, `scripts/seo-pages.mjs`, `scripts/serve.mjs`, `scripts/check-build.mjs` | Node built-ins only; `site/` is the production input; admin and local data stay outside `dist/` | `npm run build`, `npm run build:dev`, `npm run build:private-preview`, `npm run check:build -- --previews`, `test/browser.mjs` |
| Question validation and coverage | `scripts/validate.mjs`, `scripts/coverage-report.mjs`, `docs/SUBJECT_COVERAGE.md` | Deterministic counts separate all bank records from `source-verified`/`approved` questions assigned to a practice variant; draft/unassigned records never pad readiness | `test/core.test.js`, `test/dev-kit.test.mjs`, `npm run validate`, `npm run coverage` |
| Local question admin | `admin/panel.js`, `admin/prompt-similarity.js`, `scripts/admin.mjs`, `scripts/build-admin.mjs` | Local-only editor, expert-review queue, heuristic similarity candidates, and JSON backups; generated workspace stays outside public `dist/` | `test/admin-browser.mjs`, `test/dev-kit.test.mjs`, `npm run build:admin`, `npm run check:build` |
| Developer workflow | `AGENTS.md`, `.github/copilot-instructions.md`, `.github/prompts/`, `scripts/status.mjs`, `scripts/check-changed.mjs`, `scripts/checkpoint.mjs` | Reusable prompts and local Node/npm tooling; no service/API or added package | `test/dev-kit.test.mjs`, `npm run check:quick`, `npm run check:changed`, `npm run check:full` |

## Entrypoints

- Public build: `npm run build`; release checks: `npm run check:full`.
- Source/local build: `npm run dev`; closed loopback Private Preview: `PORT=4175 npm run preview:private` after `npm run build:private-preview`.
- Admin: `npm run preview:admin`.
- Bank status: `npm run status`; refresh the generated coverage document separately with `npm run coverage`.

The browser regression needs a local Chromium/Chrome. Other checks use Node.js and built-in modules; there are no runtime or development package dependencies.
