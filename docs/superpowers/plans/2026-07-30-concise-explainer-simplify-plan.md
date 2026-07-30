# Concise-Explainer Skill Simplification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Overwrite `.claude/skills/concise-explainer/SKILL.md` with a simplified one-rule + one-example structure so future responses are a single short paragraph instead of a multi-section breakdown.

**Architecture:** Single-file rewrite. The skill has no scripts, no JSON config, and no consumers that read it programmatically — `SKILL.md` is the entire skill. The change is purely a content replacement.

**Tech Stack:** Markdown (skill file). No new dependencies.

## Global Constraints

- **File path unchanged:** `.claude/skills/concise-explainer/SKILL.md` — keep the same location so CLAUDE.md's `### Custom skills` table reference still resolves.
- **Frontmatter fields:** keep `name` and `description`; replace `description` text per spec.
- **Acceptance criteria:** see `docs/superpowers/specs/2026-07-30-concise-explainer-simplify-design.md` — verification step enforces all 5 criteria.
- **Out of scope:** CLAUDE.md, other skills, `docs/superpowers/specs/*`, `.claude/skills/mmx/`, `.claude/settings.local.json`, hooks.
- **No machine-readable consumers:** the skill is loaded as plain text; no JSON-schema or version pinning needed.

---

### Task 1: Rewrite SKILL.md and verify against acceptance criteria

**Files:**
- Overwrite: `.claude/skills/concise-explainer/SKILL.md` (currently 188 lines — full replacement)
- Read-only: `docs/superpowers/specs/2026-07-30-concise-explainer-simplify-design.md` (acceptance criteria reference)

**Interfaces:**
- Consumes: the spec at `docs/superpowers/specs/2026-07-30-concise-explainer-simplify-design.md` — sections "Design" (frontmatter + body) and "Acceptance Criteria"
- Produces: a `SKILL.md` file that the harness loads when the skill is invoked

- [ ] **Step 1: Replace SKILL.md with new content**

Write the following content to `.claude/skills/concise-explainer/SKILL.md` (overwrite, no merge):

```markdown
---
name: concise-explainer
description: Use when the user asks questions, requests explanations, wants clarification, learns code, software architecture, APIs, frameworks, or technical concepts. Produces short, simple answers — one paragraph, no headings, no per-section breakdown.
---

# Purpose

Answer questions briefly. One short paragraph per response.

# Rule

1. First sentence answers the question directly.
2. Follow with 1–3 short plain-English sentences.
3. No headings. No bullets unless the user asks.
4. Same format for concepts, code, and architecture.

# Example

Q: "What does JavaScript do?"

A: JavaScript is the programming language of the web. While HTML provides structure and CSS provides style, JavaScript provides behavior — anything that moves, reacts, or updates on a page.
```

- [ ] **Step 2: Verify acceptance criteria 1, 2, and 3**

Run these checks against the rewritten file:

```bash
# Criterion 1: body contains exactly one rule block, one example block, one purpose line
grep -E "^# (Purpose|Rule|Example)$" .claude/skills/concise-explainer/SKILL.md
```

Expected output: exactly three matches — `Purpose`, `Rule`, `Example`.

```bash
# Criterion 2: description no longer mentions "explaining what, why, and flow before details"
grep -c "explaining what, why, and flow" .claude/skills/concise-explainer/SKILL.md
```

Expected output: `0`.

```bash
# Criterion 3: JavaScript example appears verbatim
grep -c "JavaScript is the programming language of the web" .claude/skills/concise-explainer/SKILL.md
```

Expected output: `1` (one match in the example block).

If any check returns the wrong value, fix the file and re-run.

- [ ] **Step 3: Verify acceptance criteria 4 and 5**

```bash
# Criterion 4: no headings in the body output by default — the new file has exactly three H1s and zero H2/H3/H4
grep -cE "^#{2,4} " .claude/skills/concise-explainer/SKILL.md
```

Expected output: `0`.

```bash
# Criterion 5: CLAUDE.md and other skills unchanged
git diff --name-only CLAUDE.md .claude/skills/
```

Expected output: only `.claude/skills/concise-explainer/SKILL.md` appears. Anything else means accidental edits — `git restore` those files.

- [ ] **Step 4: Commit**

```bash
git add .claude/skills/concise-explainer/SKILL.md
git commit -m "feat: simplify concise-explainer skill to one paragraph per response" \
  -m "Replaces the multi-section output structure, code/architecture rules, and self-check checklist with a single rule and one example. CLAUDE.md reference unchanged." \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

Expected: one new commit on top of `e00b94c` (the spec commit). `git log --oneline -2` shows the spec commit then this one.
