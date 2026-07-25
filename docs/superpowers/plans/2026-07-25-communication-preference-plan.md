# Communication Preference Addition — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `## Communication Preference` section to CLAUDE.md after `## Project Root`.

**Architecture:** Single edit inserting a new top-level section into CLAUDE.md.

**Tech Stack:** N/A (documentation only)

---

## File to Modify

- `CLAUDE.md` at project root

---

## Task 1: Add Communication Preference section

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Read current CLAUDE.md to find insertion point**

Run: Read `CLAUDE.md` to find the line after `## Project Root` section.
Purpose: Identify exact location to insert new section.

- [ ] **Step 2: Insert Communication Preference section**

Use Edit tool to insert the new section after `## Project Root` (after the project root path line).

Insert this content after the line ending with "project root.":

```
## Communication Preference

Default to concise explanations.

Before giving detailed information:
- Give the short answer first.
- Summarize the concept in plain English.
- Avoid dumping information.
- Only expand when the user asks for more detail.

When explaining code or architecture:
- Explain what it does.
- Explain why it exists.
- Explain the flow in simple steps.
- Avoid unnecessary theory.
```

- [ ] **Step 3: Verify section was inserted correctly**

Run: Grep for "Communication Preference" in CLAUDE.md
Expected: Found as `## Communication Preference` heading

- [ ] **Step 4: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: add Communication Preference section to CLAUDE.md

Add communication guidelines: concise answers first, expand on
request, explain what/why/flow when showing code.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Spec Coverage Check

- [x] Communication Preference section added — Task 1, Step 2
- [x] Correct placement (after Project Root) — Task 1, Step 2

**No gaps found.**
