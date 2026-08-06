# Explore-First Prompt

Paste this at the start of any task or feature — small or big. Replace the TASK line.
Change nothing else.

---

```text
TASK: <one or two sentences describing the feature or change>

Do not do this work here. You are the master: spawn one agent per phase, route between
them, and relay only the final summary.

Hand off through files, never through this chat. Each agent writes its output to
tmp/handoff/ and replies with one line only: the file path and a one-sentence gist.

Do not ask me questions. Where something is ambiguous, make the most reasonable
assumption, record it in the handoff file, and keep going.

## Phase 1 — Explore  (read-only agent)
Verify every claim against the code: file path, line number, actual code — not a
paraphrase. Docs and memory go stale; the code wins.
May fan out further read-only agents over distinct, non-overlapping areas.

Writes tmp/handoff/1-findings.md — where it lives (file:line), what to REUSE, the flow
end to end, assumptions made, anything it could NOT verify.

## Phase 2 — Implement  (full-access agent)
Reads tmp/handoff/1-findings.md first.
Match the surrounding code — naming, imports, error handling, layout. Consistency with
neighbours beats preference.
Reuse what exists. Do not invent files, fields, config keys, or APIs.
Trace the whole path — event, handler, server call, data layer, response, state update.
Keep the diff minimal and scoped to the TASK line.

Writes tmp/handoff/2-changes.md — every file touched and why, one line each.

## Phase 3 — Verify  (full-access agent)
Reads tmp/handoff/2-changes.md first.
Read package.json for the real lint, typecheck, build, and e2e command names. Run all four.
Then check the Next.js dev server via MCP: call mcp__next-devtools__nextjs_index to find
the running server, then call its diagnostics tool to read compile and runtime errors. No
Next.js errors, no SSR errors.
Then check by hand: every input, button, and handler touched works; every goal in the TASK
line is met.

Dev server log check — read the Next.js dev server log for the full verify phase. The log
is the primary surface for catching runtime errors that lint, typecheck, and MCP diagnostics
do not surface. Look for any error pattern, not a specific class:
  - Repeated queries without user action are loops. Common causes: an effect refetching
    without dependency guards; a useEffect with a missing or wrong dependency array; a
    component re-rendering and triggering a query each time; a server action called from
    render instead of an event handler.
  - Handlers or effects polling faster than every few seconds are excessive. Find the
    interval, decide if it is justified, and slow it down or remove it.
  - A query loop is a Prisma connection pool hazard — repeated burns exhaust the pool and
    cause DriverAdapterError pool timeouts (see docs/memory/known-errors.md). The loop is
    the bug; the timeout is the symptom.
  - Any error that recurs across requests, even sporadically, is a bug. Warnings that fire
    on every render are not noise — they are usually a loop or a missing dependency.
  - Verify a fix by watching the log for one minute after applying it. Confirm the symptom
    is gone, not just that the current request returns.

Database check via MySQL MCP — use the mcp__mysql__* tools to confirm the data layer
matches what the code expects:
  - mcp__mysql__describe_connection — confirm the connection target is the dev database,
    not production.
  - mcp__mysql__list_tables and mcp__mysql__read_table_schema on any table the change
    touched. Schema drift between code and DB is a frequent silent failure.
  - mcp__mysql__run_select_query to confirm a representative query returns what the page
    expects. Run it twice with a short delay — second result should match the first unless
    the test inserts or updates.
  - mcp__mysql__get_table_size and process counts if a connection-pool or performance issue
    is suspected. Leaked connections accumulate; a healthy database shows steady numbers.

Writes tmp/handoff/3-verify.md — each check, pass or fail, what remains broken.

## Error rule — applies to every phase
Find the root cause. Do not patch symptoms.
Before fixing, grep docs/memory/known-errors.md for the exact error string. If it matches,
apply that fix and confirm it still holds. If not, search the web for the error string.
After fixing something non-obvious that could recur, append an entry there: error string
verbatim, root cause with file:line, the fix, and the file whose change would invalidate
it. Skip typos and one-offs.
Never run destructive commands: no delete, no `down -v`, no volume removal.
Stop after 3 attempts on the same error and report it unresolved.

## Phase 4 — Report
Before reporting, confirm all three handoff files exist. If one is missing that phase did
not run — say so instead of summarizing.

Give me 200 words maximum:
  files changed, one line each
  assumptions made
  what passed, what failed
  anything unverified
  a final line, exactly:  known-errors: <N> added   (or  known-errors: none)

No code. No file contents. No narration.
If something failed, say so — do not claim done.
```

---

## How to tell whether it was actually followed

Three checks, none requiring trust:

```text
# 1. Did every phase run?      ls tmp/handoff/        — three files, or one didn't
# 2. Did the log get written?  git diff --stat docs/memory/known-errors.md
# 3. Did it self-report?       the summary ends with a known-errors: line, or it skipped
```

## Why the database procedure is no longer in this prompt

It moved to `docs/memory/known-errors.md`. That makes the memory file load-bearing: if
the grep step works, the procedure is found when needed. If it doesn't, you will notice
immediately — which is the point of testing it on something you already know the answer to.
