# DAIYN Dev Kit

The Dev Kit is local-only. It adds no runtime service, AI API, package dependency, telemetry, account, or question content. `npm run status` derives counts from current subject banks and `site/core.js`; it does not call AI or modify the generated coverage document.

## Commands

| Command | Use |
| --- | --- |
| `npm run status` | Branch, HEAD, worktree state, subject/question counts, eligible local/public variants, and review-status totals. |
| `npm run check:quick` | Unit tests, lint, syntax checks, and bank validation. Useful during iteration; not a full audit. |
| `npm run check:changed` | Selects test/build/coverage checks from tracked and untracked paths changed from HEAD. Documentation-only changes do not run code checks. |
| `npm run check:full` | Quick checks, public/source/private builds, cross-build checks, and Chromium browser regression. Use before important integration/release. |
| `npm run checkpoint` | Prints the current checkpoint entry, branch, HEAD, and worktree state. |
| `npm run preview:all` | Builds the closed Private Preview and serves `dist-preview/` on `127.0.0.1`; never exposes a public preview. |

`npm run coverage` remains the authoritative generated per-subject coverage report. It writes `docs/SUBJECT_COVERAGE.md`; `status` uses the same calculation in read-only summary mode. `check:changed` runs the browser regression when application UI or subject data changes. A source-verified local-preview variant is not an approved public test. Never use demo/rejected content to increase readiness counts.

`check:full` is intentionally heavier than `check:quick` and requires Chromium/Chrome for browser regression. A full pass is still not content approval, a full WCAG/security audit, or release authorization. No deployment, push, merge, hosting, or publication is part of these commands.

## Worktree isolation for Codex and Copilot

Use one checkout/worktree per concurrently working agent. Do not point two agents at the same worktree or branch. From the repository, inspect `git status --short --branch` and `git worktree list`, then choose unused sibling paths and unique branches:

```sh
git worktree add -b agent/codex/<task> ../daiyn-codex <base-branch>
git worktree add -b agent/copilot/<task> ../daiyn-copilot <base-branch>
```

Replace placeholders with a short task slug and the intended base branch. Check that each path/branch is unused first. Each agent commits only its own verified files in its own branch. Review changes and checkpoint notes before any deliberate cherry-pick; do not merge or push as cleanup. Never remove a worktree until its branch, uncommitted changes, and unique commits are inspected and preserved.

## Reusable VS Code prompts

Use `.github/prompts/dev-task.prompt.md` to begin from the checkpoint and map, and `.github/prompts/verify-task.prompt.md` to run scoped checks and prepare a handoff. These reusable prompt files avoid depending on a particular Agent Skills rollout/version; shared project rules remain in `AGENTS.md`.

## MEJE Cloud Private Preview

```sh
npm run build:private-preview
PORT=4175 npm run preview:private
```

The server stays on loopback and sends `noindex` headers. Use the environment's authenticated HTTP Preview configured for port 4175. The public build and the local admin workspace use separate directories.
