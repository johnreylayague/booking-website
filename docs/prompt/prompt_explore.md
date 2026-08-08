# Goal Prompt (lean)

Paste this at the start of any task or feature — small or big. Replace the TASK line.
Change nothing else.

---

```text
fix this error ## Error Type
Console Error

## Error Message
Encountered a script tag while rendering React component. Scripts inside React components are never executed when rendering on the client. Consider using template tag instead (https://developer.mozilla.org/en-US/docs/Web/HTML/Element/template).


    at script (<anonymous>:null:null)
    at AdminCourtsMap (app/(protected)/admin/courts/_components/admin-courts-map.tsx:78:7)
    at AdminCourtsPage (app\(protected)\admin\courts\page.tsx:66:7)

## Code Frame
  76 |       {/* Inline script to bootstrap Leaflet — runs before React hydration */}
  77 |       {/* eslint-disable-next-line react/no-danger */}
> 78 |       <script
     |       ^
  79 |         dangerouslySetInnerHTML={{
  80 |           __html: `
  81 | (function() {

Next.js version: 16.2.10 (Turbopack)


That's a single paste-ready paragraph — covers the surface (page + table), the data path (coordinates → schema → actions → seed), the fallback chain (null → geocode → venue), the marker behavior (click → info window), the pagination rule (markers = current page only), the reference pattern to copy, the verification commands, and the error rules.

You are the master. Spawn 3 agents, route between them, relay only the final summary.

Model split — master stays on `minimax-m3[1m]` (current session model) for thinking, routing, and the final report. Each phase agent (Explore, Implement, Verify) is dispatched via the Agent tool with `model: "haiku"` — Haiku is cheap and fast for mechanical execution; the master's model handles the reasoning that threads the phases together.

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
Writes `docs/tracker/handoff/<task-slug>/3-verify.md`: each check pass/fail, what remains broken.

## Error rule (every phase)
Root cause first. Grep docs/memory/known-errors.md before fixing. Append non-obvious fixes there. No destructive cmds. Stop after 3 attempts on the same error.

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
