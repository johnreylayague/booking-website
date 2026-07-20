---
name: spec-accuracy-check
description: Use when verifying the accuracy of a spec, findings, design, or plan document in this repo — when the user wants to confirm every file:line citation, code excerpt, table, and technical claim actually matches the codebase before trusting the doc.
---

# Spec Accuracy Check

## Overview

Verify a spec / findings / design document against the actual codebase using **two parallel verification agents**, resolve any discrepancies between them with a third targeted agent, show the user a unified diff, and re-run until both agents fully agree. **Standalone verification**: do not trust other docs files — check the actual code.

## When to Use

- User asks to verify / double-check / audit a spec or findings document
- User asks "is this spec accurate?" or "check the citations"
- A doc was just written and the user wants it fact-checked before merge
- A spec claims `file:line` citations, code excerpts, IP/version mismatches, or negative facts ("X does NOT contain Y")

**Do NOT use for:**
- Live code review (use a code-review skill)
- Verifying a single small claim (just grep/read — overkill)
- Source code correctness (use debugging / TDD skills)

## Operating Principles

1. **Standalone.** Do not trust or depend on any existing docs files. Read the actual code and confirm.
2. **Two independent runs.** Dispatch two parallel agents with the same checklist. They must NOT share state.
3. **Compare.** Diff the two reports. Any claim rated differently (A vs I vs U) is a discrepancy.
4. **Show diff, then proceed.** Surface the diff to the user for visibility, then apply the fix without waiting for explicit "apply" approval — this skill is autonomous by default. Users opt in to per-edit confirmation only by saying so explicitly (e.g. "ask before each edit", "wait for apply").
5. **Targeted third agent.** When agents disagree on a single claim, dispatch a fresh narrow agent to rule on that one claim.
6. **Re-run the loop.** After applying fixes, launch two fresh parallel agents again. Stop only when both agree on every claim.
7. **Final self-check.** After consensus, do one last pass: re-read the doc, spot-check 3–5 cited line numbers yourself.
8. **No git.** Do not commit. Do not push.

## Required Tools

- `Agent` (with `subagent_type: general-purpose`, `run_in_background: true`)
- `Read`, `Grep`, `Glob` (read-only verification)
- `Edit` (only on target doc; autonomous — no per-edit approval gate)

## The Procedure

### Step 1 — Build the Checklist

Read the target document end-to-end. Enumerate every verifiable claim: file paths, line numbers, code excerpts, tables, citations, technical claims. Group by section.

**Good checklist items:**
- Each item must be independently verifiable against the actual codebase
- Prefer concrete `file:line` references over vague prose
- Include negative checks ("X does NOT contain Y") when the doc asserts an absence
- Include cross-reference checks (older docs cite the same value)
- Always include a "General / completeness" group: related files missed? off-by-one line numbers?

### Step 2 — Dispatch Two Parallel Agents

Dispatch **in the same message** so they run concurrently. Both receive **identical** checklist text.

**Agent prompt template (paste verbatim, fill in target):**

```
You are a verification agent. You are in READ-ONLY mode — do not modify any files.

Your task: Independently verify the accuracy of:
  <TARGET_DOC_PATH>

This document is a <TYPE> for <ONE_LINE_DESCRIPTION>. It claims many facts
with citations like "file:line". Your job is to check whether every factual
claim, line citation, and code reference is actually correct.

## Verification Checklist
<PASTE_CHECKLIST>

## Output Format

## Verification Report — Agent <N>

### ACCURATE claims
- [list with file:line evidence]

### INACCURATE claims
- [list with spec-said vs actual evidence]

### UNVERIFIABLE claims
- [list with reason]

### MISSED FILES / FACTS
- [list]

### SUMMARY
- Total claims checked: N
- Accurate: N | Inaccurate: N | Unverifiable: N

Be thorough. Do not trust the target document — verify everything yourself
by reading the actual files.
```

### Step 3 — Compare Outputs

For every checklist item, compare Agent 1 vs Agent 2:

- **Both ACCURATE** → no action
- **Both INACCURATE / UNVERIFIABLE** → discrepancy confirmed, prepare diff
- **Disagreement** → dispatch **third targeted agent** with narrow prompt on that single claim only

Build a discrepancy table:

```
| # | Claim summary | Agent 1 | Agent 2 | Agent 3 (if needed) | Final |
```

(A = Accurate, I = Inaccurate, U = Unverifiable)

### Step 4 — Show Diff and Proceed

Present each confirmed discrepancy as a unified diff:

```diff
--- a/<TARGET_DOC_PATH>
+++ b/<TARGET_DOC_PATH>
@@ <Section / context>
- old line
+ new line
```

Surface the diff to the user, then continue immediately — do not wait for "apply" or other approval. This skill runs edits autonomously by default.

### Step 5 — Apply Fixes

Use the `Edit` tool. Read the file first if you haven't. Apply every confirmed discrepancy in this iteration before re-running.

### Step 6 — Re-run the Loop

Launch **two fresh parallel agents** with the same checklist against the updated doc. Repeat Steps 3–5 until:

- Both agents return **zero INACCURATE / UNVERIFIABLE claims**, AND
- The discrepancy table is empty.

### Step 7 — Final Self-Check

When the loop converges:
1. Re-read the target doc end-to-end
2. Spot-check 3–5 cited line numbers yourself (read actual files at those lines)
3. Confirm every fix landed at intended location
4. Summarize for user: iterations, fixes applied, final accuracy state

## Output Contract

When this skill is invoked, produce (in order):

1. The verification checklist (built from the target doc)
2. Confirmation that two parallel agents were dispatched
3. The discrepancy table comparing their reports
4. Any targeted 3rd-agent ruling on disputed claims
5. Unified diff(s) for confirmed discrepancies
6. Apply fixes immediately (this skill is autonomous — no "apply" gate)
7. After fix + re-run: convergence summary

## Constraints

- ❌ Do not commit
- ❌ Do not push
- ❌ Do not modify source code (controllers, views, config, libraries) — this is a docs verification pass
- ✅ Edits allowed ONLY on the target document (autonomous — no per-edit approval gate)
- ✅ Verify from actual codebase, not from other docs

## Common Mistakes

| Mistake | Fix |
|---|---|
| Trusting other docs instead of reading code | Read the actual file at the cited line. Always. |
| Skipping the parallel-agent step (just doing one self-pass) | Two agents catch different rationalizations. Non-negotiable. |
| Applying fixes without showing diff | Always show the diff in the same response, then apply. No "apply" gate — this skill runs autonomously. |
| Marking consensus after one matching pair | Re-run after every fix — agents may disagree on new content. |
| Modifying source code instead of the doc | This skill is docs-only. Source code changes are out of scope. |
| Committing or pushing without permission | Forbidden. User controls git operations. |

## Red Flags — STOP and Re-read the Skill

- About to edit source code → wrong skill, abort
- About to apply a fix without showing diff first → stop, show the diff first
- Single agent run claimed "done" → not done, dispatch the second
- Agents agreed on first try → still re-run after fixes to verify
- (removed: per-edit approval gate — this skill is autonomous)