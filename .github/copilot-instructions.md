# DAIYN repository guidance

- Follow [AGENTS.md](../AGENTS.md); this file adds no exceptions. Keep work static-first, free, local-first, and do not change site behavior or question content unless requested.
- Start with `npm run status`, [docs/PROJECT_MAP.md](../docs/PROJECT_MAP.md), [docs/CHECKPOINT.md](../docs/CHECKPOINT.md), and the relevant item in [docs/TASK_QUEUE.md](../docs/TASK_QUEUE.md). Read only files needed for the task.
- Use `npm run check:changed` during development. Run `npm run check:full` before important integration or release; quick checks are not a full audit.
- Keep each agent in its own worktree. Never overwrite another agent's or user's changes; do not push, merge, or publish without explicit approval.
