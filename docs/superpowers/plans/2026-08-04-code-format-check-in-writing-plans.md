# Add Code-Format Compliance Check to Writing Plans

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every task in every implementation plan ends with a code-format compliance check — cross-reference the edited files against `docs/notes/code-format.md` before committing.

**Architecture:** Append a new "Code-Format Check" step to every task in the plan template. After implementation (but before the commit step), the agent/engineer reads `docs/notes/code-format.md` and verifies each created/modified file against all applicable rules. Problems found are fixed before proceeding.

**Tech Stack:** `docs/notes/code-format.md` (existing rules), plan templates (this plan).

---

## Global Constraints

- The code-format check is **append-only** to each task's steps — it never removes or renumbers existing steps.
- If no files in a task violate the rules, the check passes with no changes.
- If violations are found, fix them before the commit step.

---

## Task 1: Verify the current code-format rules

**Files:**
- Read: `docs/notes/code-format.md` (full file)

**Interfaces:**
- Produces: knowledge of all 9 existing rules and their applies-to scopes

- [ ] **Step 1: Read docs/notes/code-format.md**

```bash
cat docs/notes/code-format.md
```

List the rules with their applies-to scopes for reference:

1. JSX `.map()` callbacks — explicit return
2. Route-scoped code — `_lib/` for helpers, `_components/` for components
3. Page files — one function only, components in `_components/`
4. Type imports — place at the top, not inline
5. Backend folder layout — only `data/`, `services/`, `actions/`
6. DTO interfaces — central type registry in `data/dto-types.ts`
7. Reusable DTO helpers — `data/dto-helpers.ts`
8. DTO functions — explicit return type + inline Prisma → DTO mapping
9. Guard results — store before acting, `redirect()` only in page/layout

---

## Task 2: Identify where the code-format check step goes

**Files:**
- Modify: the writing-plans skill template (via this plan's output)

**Implementation:**

In the writing-plans skill (`skills/writing-plans/SKILL.md`), the task structure currently ends with a commit step:

```
- [ ] **Step N: Commit**
```bash
git add ...
git commit -m "..."
```

Insert a **new step** between the implementation step and the commit step:

```
- [ ] **Step N: Code-format compliance check**

Read `docs/notes/code-format.md` and verify each created or modified file
against all applicable rules. Fix any violations before committing.

Reference: docs/notes/code-format.md (rules 1–9, applies-to scopes)
```

---

## Task 3: Update this plan's tasks to include the check

**Files:**
- Modify: `docs/superpowers/plans/2026-08-04-code-format-check-in-writing-plans.md` (this file — add the step to Task 1 and Task 2)

Apply the new step to Task 1 and Task 2 above. For Task 1 (reading the rules), the "implementation" step is the read itself — the code-format check is simply confirming `docs/notes/code-format.md` is readable and has content. For Task 2 (updating the skill), the code-format check is confirming the skill template is valid.

---

## Manual Testing Commands

```bash
# Read the rules
cat docs/notes/code-format.md

# Verify the writing-plans skill was updated
cat .claude/skills/writing-plans/SKILL.md | grep -A5 "Code-Format"

# Confirm every future plan generated will have the check step
```

---

## Self-Review Checklist

- [ ] Task 1 and Task 2 each have the new code-format check step inserted before the commit step.
- [ ] The check step references `docs/notes/code-format.md` and explicitly calls out rules 1–9.
- [ ] No existing steps are removed or renumbered.
- [ ] The writing-plans skill template is the canonical source updated.
