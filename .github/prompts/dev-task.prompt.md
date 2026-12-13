---
name: daiyn-dev-task
description: Start a focused DAIYN task without rereading the whole repository
agent: agent
---

Work only on this request. First run `npm run status`, then read [AGENTS.md](../../AGENTS.md), [docs/PROJECT_MAP.md](../../docs/PROJECT_MAP.md), [docs/CHECKPOINT.md](../../docs/CHECKPOINT.md), [docs/MASTER_PLAN.md](../../docs/MASTER_PLAN.md), and [docs/TASK_QUEUE.md](../../docs/TASK_QUEUE.md). Use the project map to open only the files and tests relevant to the request.

Before editing, inspect the branch and worktree changes. Preserve unrelated edits. Keep the static-first, free, local-only architecture; do not change site behavior or question-bank content unless asked. Implement the smallest complete change, run `npm run check:changed`, and update the checkpoint and related docs when project state changes. Use a separate worktree when another agent may be working concurrently. Never push, merge, or publish without explicit approval.
