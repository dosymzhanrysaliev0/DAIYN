# Project instructions

- Keep this project static-first and usable without accounts, payment, ads, trackers, or required server APIs.
- Keep access free and unlimited. Do not add required registration, advertising, tracking pixels, analytics SDKs, student-data sales, or paid API dependencies.
- All tests are free and unlimited, with no daily or monthly cap, paid tiers, in-test ads, hidden tracking, personalized ads, or sale of student data. The required monthly infrastructure cost target is 0 KZT. Obtain explicit owner authorization before adding paid APIs, servers, databases, subscriptions, payments, domains, or billing details.
- Keep all 16 subjects visible. Each subject card shows only its name and “20 сұрақ”; clicking opens its numbered variants. Never repeat questions or count draft/rejected content to make a variant appear ready.
- A one-subject variant is exactly 20 unique questions with the 10/6/4 easy/medium/hard split. The local development builds may use `source-verified` records with their status displayed. The full exam may use those records only in the explicit loopback Private Preview build. Serve it on localhost. Public tests require `approved` records.
- Keep lesson/practice material separate from completed test attempts, and state plainly when a subject test is still being prepared.
- Keep a user-controlled light/dark theme choice saved locally and apply it to every first-party page without a visible theme flash.
- Do not deploy or publish unless the user explicitly asks in a separate request. Do not add paid services, card requirements, or surprise billing.
- Keep question banks split by subject. Every question must include attribution/source, author, license, language, version, review status and point value. Demo/unverified questions stay `draft`; never label demo scores as official ҰБТ results.
- Before a question can be `approved`, require an identified author, source reference, and resolved license. External question text must not be copied without reuse rights.
- Keep `admin/` and local audit data out of `site/` and the production build. Do not add user names, contacts, or student history to shareable result text.
- Treat imported JSON as untrusted. Validate it, bound file size, escape all rendered text, and do not use `innerHTML` with unescaped user content.
- Keep progress local in IndexedDB. Any future server database, account, or sync feature requires new architecture and privacy review before implementation.
- Update docs and the production audit with each material change. Run `npm test`, `npm run lint`, `npm run validate`, and `npm run build` for implementation work.
- Use official NTC guidance for exam counts/format. Recheck current official scoring rules before claiming partial-credit scoring is official.
- Follow [SECURITY.md](docs/SECURITY.md), [PRIVACY.md](docs/PRIVACY.md), and [DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Phase 2 content and release rules

- The current official reference is the NTC 2026 specification set checked on 2026-12-06. Do not present an unverified 2027 change as official; recheck the NTC before changing the blueprint.
- Use `npm run coverage` for live bank and review-status counts. Never inflate question counts or alter review metadata to unlock any mode.
- Public 20-question subject practice may use only 20 approved, unique questions with the 10/6/4 difficulty split. The 120-question/140-point exam also must satisfy each official subject, task-type, context, and score quota.
- Before moving a question beyond `draft`, require subtopic, learning objective, exact official section, explanation, and answer-key validation. `source-verified` additionally requires a precise HTTPS source, the checked claim, and check date/method. `auto-validated` does not claim source verification; neither status means expert approval. Rights review and an identified human reviewer are required before `approved`.
- P0 first delivers one complete variant per subject, then five per subject with at least 100 unique eligible questions.
- The verified current Rule 18 scoring logic is documented in `docs/QUESTION_QUALITY.md`; retain its tests and do not claim demo results are official scores.
- The progress import limit is 5,000,000 bytes (5 MB). Keep UI, code and docs aligned; validate imported data and keep it on-device.
- Question reports are stored locally and prepared for the student to copy/send. Do not imply they are delivered to the project owner until a safe, configured delivery channel exists.
- The Phase 2 build is static-first and has no runtime API, account, database or paid service. Do not deploy, create an arbitrary GitHub destination, or publish content without a configured private repository and the user's explicit release request.
- `docs/SUBJECT_COVERAGE.md` is generated from official section lists and live bank counts with `npm run coverage`; regenerate it after changing question data or specifications.
- The GitHub Actions workflow is a scaffold only until the user configures a private Git remote. Never add deploy steps to the quality workflow.

## Master Goal 6.0

- Resume from [CHECKPOINT](docs/CHECKPOINT.md). Confirm the current branch, worktree, last commit and uncommitted changes before editing. Use [MASTER_PLAN](docs/MASTER_PLAN.md) for scope and [TASK_QUEUE](docs/TASK_QUEUE.md) for the next available item.
- Update CHECKPOINT before and after each small task with its level, previous verified commit, changes, tests, remaining work and the next action. Update ROADMAP and CHANGELOG when the project state changes. Commit tested increments locally.
- Preserve guest access and existing progress. Account screens can be local prototypes. A real auth provider, a database and device sync each await the owner's approval. Public deployment and GitHub pushes also require separate approval. Do not force push or merge to main.
