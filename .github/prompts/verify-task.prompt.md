---
name: daiyn-verify-task
description: Verify a DAIYN change and prepare a concise handoff
agent: agent
---

Inspect the current diff and run `npm run check:changed`. If this change is an important integration or release candidate, also run `npm run check:full`; do not describe quick checks as a full audit. Verify that generated content counts and review statuses remain honest, the public build includes only approved questions, and Private Preview remains loopback-only. Update [docs/CHECKPOINT.md](../../docs/CHECKPOINT.md), [docs/TASK_QUEUE.md](../../docs/TASK_QUEUE.md), [docs/ROADMAP.md](../../docs/ROADMAP.md), [docs/CHANGELOG.md](../../docs/CHANGELOG.md), and [docs/PRODUCTION_AUDIT.md](../../docs/PRODUCTION_AUDIT.md) when applicable. Do not commit unless explicitly requested; never push, merge, or publish without separate approval.
