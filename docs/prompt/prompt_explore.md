# Goal Prompt (lean)

Paste this at the start of any task or feature — small or big. Replace the TASK line.
Change nothing else.

---

```text
TASK:  Fix venues-search.tsx lint errors — remove setState from useEffect, fix exhaustive-deps warning. Match the courts-search.tsx pattern exactly.

You are the master. Spawn 3 agents, route between them, relay only the final summary.

Model split — master stays on `minimax-M2.7` (current session model) for thinking, routing, and the final report. Each phase agent (Explore, Implement, Verify) is dispatched via the Agent tool with `model: "haiku"` — Haiku is cheap and fast for mechanical execution; the master's model handles the reasoning that threads the phases together.

Hand-off: files only. Each agent writes `docs/tracker/handoff/<task-slug>/<N>-<verb>.md` (1-explore, 2-implement, 3-verify) and replies with one line: path + 1-sentence gist. Handoff files are tracked in git — write them as if a teammate will read them later. Re-runs on the same task overwrite; git history preserves prior versions. No questions — assume and record in the handoff.

## 1 — Explore (read-only)
Verify against actual code (file:line). Code wins over docs/memory. May fan out further read-only agents.
Writes `docs/tracker/handoff/<task-slug>/1-explore.md`: locations, what to reuse, end-to-end flow, assumptions, anything unverified.

## 2 — Implement (full-access)
Read `docs/tracker/handoff/<task-slug>/1-explore.md` first. Match neighbours (naming, imports, errors). Reuse what exists. Trace the full path. Keep diff minimal.
Writes `docs/tracker/handoff/<task-slug>/2-implement.md`: each file touched + why, one line each.

## 3 — Verify (full-access)
Read `docs/tracker/handoff/<task-slug>/2-implement.md` first.
- Run lint, typecheck, build, e2e (real command names from package.json).
- Next.js MCP: index dev server → diagnostics. No compile / runtime / SSR errors.
- Hand-test every input/button/handler. Every TASK goal met.
- Watch dev log for query loops, polling, recurring errors (Prisma pool hazard).
- DB MCP: confirm target connection, schema, representative query.
- After every server action: tail dev log + run MariaDB triage (`docs/memory/known-errors.md` is the source of truth). Always-on, not optional.
- Dispatch `/run-qa` (`.claude/commands/run-qa.md`) to spawn the qa-engineer sub-agent for end-to-end testing. Never test by hand where a server action is involved.
Writes `docs/tracker/handoff/<task-slug>/3-verify.md`: each check pass/fail, what remains broken.

## Error rule (every phase)
Root cause first. Grep docs/memory/known-errors.md before fixing. Append non-obvious fixes there. No destructive cmds. Stop after 3 attempts on the same error.

## DB connection abort rule (every phase)
If the dev log shows `Aborted connection N to db: 'court_booking' user: 'root' host: '<ip>' (Got an error reading communication packets)` — restart the database: `docker compose restart mariadb`. Wait for healthy, then retry the server action once. NEVER `docker compose down -v` or anything that touches the `mariadb_data` volume. Escalation: 1 restart/hour = normal, 2 in 10 min = human. Source of truth: `docs/memory/known-errors.md`.

## 4 — Report
Confirm 3 handoff files exist; if one missing, say so. Then ≤200 words:
  - files changed, one line each
  - assumptions made
  - what passed, what failed
  - anything unverified
  - final line: `known-errors: <N> added` or `known-errors: none`
No code. No narration. If something failed, say so — do not claim done.
```

---

## How to tell whether it was actually followed

Three checks, none requiring trust:

```text
# 1. Did every phase run?      ls docs/tracker/handoff/<task-slug>/  — three files, or one didn't
# 2. Did the log get written?  git diff --stat docs/memory/known-errors.md
# 3. Did it self-report?       the summary ends with a known-errors: line, or it skipped
```

## Why the database procedure is no longer in this prompt

It moved to `docs/memory/known-errors.md`. That makes the memory file load-bearing: if
the grep step works, the procedure is found when needed. If it doesn't, you will notice
immediately — which is the point of testing it on something you already know the answer to.
