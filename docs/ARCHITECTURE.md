# Architecture

## MVP design

```mermaid
flowchart LR
  Browser[Student browser] --> Shell[Static HTML, CSS, JS]
  Shell --> Manifest[Question manifest]
  Shell --> SubjectJSON[Lazy-loaded subject JSON]
  Shell --> IDB[(IndexedDB on this device)]
  Build[Local Node build scripts] --> Dist[Static dist/]
  Dist -. optional, not deployed .-> Pages[Cloudflare Pages]
  Admin[Local CLI question editor] --> SubjectJSON
```

There is no runtime server application, account, database, payment flow, or analytics. Browser code selects questions, runs the timer, grades the learning demo, creates the review and stores progress locally. `site/data/manifest.json` names the subjects and their files. `site/data/questions/<subject>.json` is loaded only for selected subjects. `site/core.js` contains framework-free selection, grading, official Rule 18 scoring and validation helpers. `site/progress-store.js` persists student state in IndexedDB and falls back to localStorage only if IndexedDB is unavailable. The 5 MB import is validated and bounded before merging.

The local editor is a Node CLI in `scripts/admin.mjs` plus the `admin/` notes. It is deliberately outside `site/`, which is the only input copied into `dist/`. It has no network listener or authentication boundary.

## Content and exam reference

`schemas/question.schema.json` describes records. `scripts/validate.mjs` applies project checks to every JSON question and confirms counts. Each question bank remains separate by subject; a 100k-scale store would need measured topic chunking/indexing work before it is considered ready. No 10k/100k performance benchmark has been run.

`site/data/exam-config.json` records the NTC 2026 reference format: 120 questions, 140 max points and 240 minutes. The builder can assemble this plan only from a sufficiently large approved pool. A unit test builds it from synthetic fixtures; that does not mean the real content is ready. The current multi-select Rule 18 scoring has source-backed tests; demo results remain nonofficial. Sources and dates are in [QUESTION_QUALITY.md](QUESTION_QUALITY.md) and [SUBJECT_COVERAGE.md](SUBJECT_COVERAGE.md). 2026 specs do not imply an unverified 2027 change.

All 16 subject cards remain visible. A subject opens five fixed 20-question variants; each variant is independently checked for unique IDs/prompts and the 10/6/4 difficulty split. Localhost may use `auto-validated` or `source-verified` records and surfaces their status. Public builds only use `approved` records. The 120-question combo builder remains approved-only.

`npm run build` also generates one indexable 2026 subject guide per bank plus a subject directory (18 public pages including home). It lists official specification headings and transparent content counts; no thin topic pages or search-engine claims are generated. `npm run coverage` refreshes the checked-in section-by-section coverage matrix.

The service worker pre-caches the shell and official subject guide pages. Question JSON is fetched only when a student selects that subject and is then cached for offline use. The app does not pre-download every bank.

## Deployment shape

`npm run build` copies `site/` to `dist/`, then generates canonical, robots and sitemap files. Set `SITE_URL` to an HTTPS domain for a production candidate build; HSTS is added only for HTTPS. Static Pages requests do not invoke a Function. Cloudflare automatically serves compressed static assets and ETags; see [Pages serving configuration](https://developers.cloudflare.com/pages/configuration/serving-pages/).

## Future database integration

No PostgreSQL or Supabase integration is included. If accounts or multi-device sync are requested later, design a migration first: explicit consent, user-owned export/delete, role and row authorization, server-side validation, database backup, data location, retention and current Kazakhstan privacy-law review. Keep browser-only mode available.
