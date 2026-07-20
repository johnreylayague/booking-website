---
name: creating-tickets
description: Use when drafting a development ticket in the parking_dev repo (or any repo that uses the TICKET-XXX-{slug}.md format under docs/ticket/). Triggers when user says "create a ticket", "draft a ticket", "write up a ticket", or "add a new TICKET-NNN" — produces a ticket matching TICKET-TEMPLATE.md section-for-section, including all discipline-enforcing elements (Git Policy, DoD test mapping, Out-of-scope "do NOT modify" paragraph, Suggestions section).
---

# Creating Tickets

## Overview

Every ticket in this repo follows `docs/ticket/TICKET-TEMPLATE.md` exactly.
Deviating from the structure (skipping a section, merging two sections,
dropping the Git Policy) is the failure mode this skill prevents. Pressure
to "keep it tight" or "it's a small ticket" is the most common trigger
for those drops — the discipline rules below close that loophole.

## When to Use

- User says "create a ticket", "draft a ticket", "write up a ticket",
  "add a TICKET-NNN"
- Work item is bug-fix / feature / refactor scoped to a single ticket
- Repo has `docs/ticket/TICKET-TEMPLATE.md` and one or more existing
  `TICKET-NNN-*.md` files

**Do NOT use for:** spec docs, design docs, exploration notes, plans,
PR descriptions — those have their own formats under `docs/superpowers/`.

## Core Rule

**Every ticket MUST contain all 14 sections in the order below, with
the section headings spelled exactly as listed.** Skipping or merging a
section because "this ticket doesn't need it" is a violation. The
template is the contract — fill every section.

## Required Sections (in order)

1. `# TICKET-NNN: [Short descriptive title]` — `NNN` is zero-padded to 3
   digits; slug after the dash matches the title in kebab-case
2. `## Problem` — what is broken/missing, who is affected, what happens
   if unsolved. Include file:line references where applicable.
3. `## Requirements` — specific, testable bullets. Each requirement must
   be verifiable by an automated test.
4. `## Out of scope` — explicit non-goals, **including things an agent
   might reasonably add unprompted** (sync, retries, notifications,
   related-but-adjacent features). End the section with the
   **"Do NOT modify, refactor, 'clean up,'…" paragraph verbatim** from
   TICKET-TEMPLATE.md.
5. `## Constraints & Conventions` — reuse existing keys/names/patterns;
   pin down which existing helper to use so the agent doesn't reinvent;
   non-functional constraints (perf, no layout shift, browser support).
6. `## Testing` — named tests (TEST 1, TEST 2, …) with concrete steps;
   include "What NOT to test" subsection; include "Browsers" subsection
   naming the target browser matrix.
7. `## Impact Analysis` — list every caller/consumer of changed
   functions/config; explicit conflict-check paragraph; "stop and ask"
   instruction for unresolvable conflicts.
8. `## Rollback Plan` — how to disable/revert in production
   (feature flag, `git revert`, config toggle).
9. `## Definition of Done` — **MUST include a test-to-requirement mapping**
   (which TEST covers which requirement); **MUST include "proof of work"
   bullets**: full test output green, list of affected callers,
   screenshot/trace/recording demonstrating the behaviour.
10. `## Files Edited & Affected Areas` — **MUST be filled with expected
    edits**, not left as `[file] — [reason]` placeholders. Include both
    "Created / Modified / Deleted" with one-line reasons AND an
    "Affected but not edited" list for scope-adjacent files.
11. `## Suggestions / Open Questions` — flag ambiguities, missing info,
    follow-up tickets. Not optional to review.
12. `## Rollout` — staged rollout, feature flag, branch order.
13. `## Git Policy (strict)` — **verbatim from template.** Do not soften,
    rephrase, or omit even if "this is a small ticket". Marked "(strict)"
    for a reason.
14. `## Status` — `open` for new tickets.

## Discipline Rules (Non-Negotiable)

- **Git Policy is mandatory on every ticket.** Pressure to skip it
  ("it's an internal ticket", "we already know the policy") is the
  trap. Keep it verbatim.
- **Definition of Done MUST map tests → requirements.** A list of tests
  in the Testing section without that mapping back to DoD is a
  violation. If you wrote TEST 1, TEST 2, …, the DoD section must say
  "TEST 1 → requirement X" for each.
- **Files Edited section MUST list expected edits.** Leaving the
  `[file] — [reason]` template placeholders in place is a violation —
  the template's own preamble says "This list must be filled in before
  the ticket can move to done — it is not optional documentation."
- **Out-of-scope section MUST end with the "Do NOT modify, refactor,
  'clean up,'…" paragraph verbatim.** This is the legal fence that
  stops scope creep mid-implementation. Re-typing it (don't summarise).
- **Suggestions section is mandatory.** An empty or missing section
  means the work item wasn't reviewed for ambiguities.
- **Testing section MUST name TEST 1, TEST 2, …** with concrete steps
  and a "What NOT to test" subsection. A bulleted feature list is not
  a substitute.
- **Impact Analysis MUST include the "Explicitly check for conflicts"
  paragraph.** Generic phrasing ("check for conflicts") is not enough —
  copy the template's wording.

## Workflow

1. **Find the next ticket number.** `ls docs/ticket/TICKET-NNN-*.md` and
   pick the next number. Skip deleted/numbered ranges — the lowest
   unused 3-digit number wins.
2. **Read TICKET-TEMPLATE.md** at `docs/ticket/TICKET-TEMPLATE.md`. This
   is authoritative for headings and wording of the discipline
   paragraphs.
3. **Read at least one existing TICKET-NNN-*.md** for tone and the
   repo-specific patterns (file:line references, controller names,
   session keys, etc.).
4. **Draft each section.** If a section genuinely does not apply
   (e.g. no browsers for a backend-only ticket), write "N/A — [reason]"
   instead of deleting the heading.
5. **Self-review before saving:**
   - All 14 headings present, in order, exact spelling
   - Git Policy paragraph verbatim from template
   - "Do NOT modify…" paragraph verbatim in Out of scope
   - DoD has test-to-requirement mapping
   - Files Edited is filled with expected edits (not placeholders)
   - Suggestions has at least one bullet
   - Testing has TEST N subsections + "What NOT to test" + "Browsers"
   - Impact Analysis has the "Explicitly check for conflicts" paragraph
6. **Save at** `docs/ticket/TICKET-NNN-{slug}.md` where `{slug}` is the
   kebab-case short title.

## Quick Reference

| Section | Verbatim-from-template? | Must be filled? |
|---|---|---|
| Problem | no | yes |
| Requirements | no | yes |
| Out of scope | **yes (closing paragraph)** | yes |
| Constraints & Conventions | no | yes |
| Testing | no (use TEST N naming) | yes |
| Impact Analysis | **yes ("Explicitly check for conflicts")** | yes |
| Rollback Plan | no | yes |
| Definition of Done | no (test mapping required) | yes |
| Files Edited | no (placeholders NOT allowed) | yes |
| Suggestions | no | yes (≥1 bullet) |
| Rollout | no | yes |
| Git Policy (strict) | **yes (entire section)** | yes |
| Status | `open` literal | yes |

## Common Mistakes

- **Skipping Git Policy because "this is internal."** Violation. Keep it.
- **Leaving Files Edited as `[file] — [reason]` placeholders.** Violation —
  fill with expected edits.
- **Defining tests as a flat bullet list instead of TEST 1 / TEST 2 / …**
  Violation — name them and add a "What NOT to test" subsection.
- **Empty Suggestions section.** Violation — review the work item for
  ambiguities and flag at least one.
- **Merging DoD into Testing.** Two separate sections, always.
- **Re-typing Git Policy in your own words.** Violation — copy verbatim.
- **Dropping the "Do NOT modify, refactor, 'clean up,'…" paragraph**
  from Out of scope. Violation — copy verbatim from the template.
- **Numbering the ticket wrong** (`TICKET-12` instead of `TICKET-012`,
  or duplicating an existing number). Always check existing tickets
  first.

## Red Flags — STOP and Rewrite

- You skipped Git Policy
- Files Edited still has `[file] — [reason]` placeholders
- DoD has no test-to-requirement mapping
- Out of scope has no "Do NOT modify…" paragraph
- Suggestions is empty or missing
- Tests are a flat bullet list, not TEST 1 / TEST 2 / …
- You paraphrased the Git Policy wording

**All of these mean: delete the ticket, restart from the template.**