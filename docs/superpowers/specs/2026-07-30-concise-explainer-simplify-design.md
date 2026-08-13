# Concise-Explainer Skill Simplification Design

## Overview

Simplify the `concise-explainer` skill to produce a single short paragraph per response. Remove the multi-section output structure, code/architecture-specific rules, and self-check checklist. Keep the `answer first` principle.

## Motivation

The current skill produces structured output with sections like `Short Answer`, `Plain English`, `How It Works`, and `More Details`, plus separate rule sets for code and architecture explanations. The user wants shorter, simpler responses modeled on this example:

> JavaScript is the programming language of the web. While HTML provides structure and CSS provides style, JavaScript provides behavior — anything that moves, reacts, or updates on a page.

## Scope

- **In:** `.claude/skills/concise-explainer/SKILL.md` — overwrite the file.
- **Out:** CLAUDE.md, other skills, docs folders, hooks, settings.

## Design

### Frontmatter

Keep `name: concise-explainer`. Replace `description` with:

```
Use when the user asks questions, requests explanations, wants clarification, learns code, software architecture, APIs, frameworks, or technical concepts. Produces short, simple answers — one paragraph, no headings, no per-section breakdown.
```

### Body

Replace the entire body (from line 6 onward, after the closing frontmatter `---`) with:

```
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

### Removal List

The following are removed in the rewrite:

- 4-step response workflow (Answer First, Plain English Summary, Explain Simply, Expand Only When Needed)
- Code Explanation Rules (the 4 questions: what / why / how / why designed this way)
- Architecture Explanation Rules (5-step order)
- Default Output Structure (Short Answer / Plain English / How It Works / More Details)
- Self-Check checklist

## Acceptance Criteria

1. `SKILL.md` body contains exactly one rule block, one example block, and one purpose line — no other sections.
2. Frontmatter `description` no longer mentions "explaining what, why, and flow before details" or "code, architecture, systems, libraries, frameworks, or design patterns".
3. The JavaScript example from the user's request appears verbatim in the example block.
4. No headings appear in any model output by default.
5. CLAUDE.md and other skills remain unchanged.

## Risk

Low. The skill has no machine-read dependencies (no scripts, no JSON config). CLAUDE.md lists `concise-explainer` in its `### Custom skills` table — that reference still works because the file path and name are unchanged.

## Rollback

`git revert` the commit that introduces the rewrite. Previous `SKILL.md` content is preserved in git history (commit `31728ab`).
