---
description: Pick a task from docs/tracker/tasks.md and run it through the Explore → Implement → Verify workflow
argument-hint: '<task-number | task-description>'
---

## /goal

Solve a task from `docs/tracker/tasks.md` end-to-end using the master → sub-agent workflow.

### 1. Pick the task

1. Read `docs/tracker/tasks.md` (Markdown table, columns `# | Task | Due | Status`).
2. If the user passed a numeric argument (`/goal 5`) → select that row.
3. If the user passed a description → fuzzy-match against the `Task` column.
4. If no argument → pick the lowest-`#` row whose Status is `⬜ Not started`.
5. Echo the chosen row before continuing:

   ```
   Task #<n>: <task title> (due <due date>)
   ```

6. Derive `<task-slug>` as `<n>-<kebab-case-of-title>` (e.g. `5-operating-hours-crud`).
7. Create `docs/tracker/handoff/<task-slug>/` if it does not exist.

### 2. Run the workflow

Follow `docs/prompt/prompt_explore.md` exactly:
- **1 — Explore** (Haiku, read-only): writes `1-explore.md`.
- **2 — Implement** (Haiku, full-access): writes `2-implement.md`.
- **3 — Verify** (Haiku, full-access): runs lint/typecheck/build, Next.js MCP diagnostics, hand-tests every input/button, writes `3-verify.md`.
- Master stays on the current session model; dispatches each phase via the Agent tool with `model: "haiku"`.
- Sub-agents reply with one line: path + 1-sentence gist. Master relays only the final ≤200-word report.

### 3. Update the tracker

If all three handoff files exist AND the Verify phase reports no failures:
- Edit `docs/tracker/tasks.md` and replace the row's Status cell (`⬜ Not started`) with `✅ Done`.

If any phase failed: leave the tracker row unchanged; report the failure in the final summary.

### 4. Final report

Same ≤200-word format as `prompt_explore.md`:
- files changed, one line each
- assumptions made
- what passed, what failed
- anything unverified
- final line: `known-errors: <N> added` or `known-errors: none`

### Error rule

Root cause first. Grep `docs/memory/known-errors.md` before fixing. Append non-obvious fixes there. No destructive commands. Stop after 3 attempts on the same error.
