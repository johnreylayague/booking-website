# Wire `docs/notes/code-format.md` into the `engineering-workflow` skill

## Objective

Make the `engineering-workflow` skill explicitly require following the code format and style rules documented in `docs/notes/code-format.md`, so any agent running through the workflow has a direct pointer to the convention document instead of relying on the existing abstract "follow existing project conventions" wording.

## Current Behavior

`.claude/skills/engineering-workflow/SKILL.md` (969 lines, 24 top-level sections) is the project's mandatory engineering workflow. It currently says, abstractly:

- `SKILL.md:535` (under `## Phase 6 — Implementation → Execute From the Plan File`): `- follow existing project conventions`
- `SKILL.md:816` (under `## Feature Implementation Workflow`): `- existing conventions`

Neither line points at a concrete convention document. A `Grep` for `code-format` across the entire file returns zero matches. The file has no top-level or sub-level reference to `docs/notes/code-format.md`.

Meanwhile, `docs/notes/code-format.md` (112 lines, 3 numbered sections — §1 JSX `.map()` explicit return, §2 `_lib/`/`_components/` split, §3 page files one function only) is the project's living home for code format and style rules. The user wants the `engineering-workflow` skill to **map** to and **follow** those rules. Nothing more — no new gating, no scope expansion, no new-convention workflow.

The repo's established pattern for "this skill depends on X convention doc" is a backtick-wrapped inline path (e.g. `engineering-workflow/SKILL.md:217`, `add-code-format-rule/SKILL.md:65`, `playwright-testing/SKILL.md:93`). No link form, no "Source of Truth" section, no "See also" footer.

## Approach

Insert **one** new top-level section, `# Code Format Conventions`, immediately after the existing `# Prisma Migration Rules` section (which ends at `SKILL.md:677` with a `---` separator) and before `# MariaDB Connection Recovery (Docker)` (`SKILL.md:679`).

Placement rationale: the file already bolts reference-style rules on at the end (Prisma Migration Rules, MariaDB Connection Recovery, Debugging Workflow, Feature Implementation Workflow, Refactoring Workflow). Adding the new section in that band matches the established pattern and keeps it discoverable in the TOC. Adding only an inline bullet at `SKILL.md:535` was rejected as not discoverable.

Section text (minimal, matching the file's imperative-bullet voice and the user's "thats it" direction):

```markdown
# Code Format Conventions

All code format and style rules live in `docs/notes/code-format.md`.

## Before Writing or Editing Code

Before writing or editing any source file:

- read `docs/notes/code-format.md`
- apply the numbered rules that match the file type and route segment
```

Voice notes (verified against the existing file):
- top-level section uses `#`, subsections use `##` (`SKILL.md:611`, `SKILL.md:613`, etc.)
- bullets are lowercase, imperative, **no trailing period** (`SKILL.md:533-537`, `SKILL.md:621`)
- blank line separates each block (`SKILL.md:497-498`, `SKILL.md:540-541`)
- inline doc references use backticks, not markdown links (`SKILL.md:217`, `SKILL.md:222`)

The two existing abstract references to "conventions" at `SKILL.md:535` and `SKILL.md:816` are **left unchanged** — they remain valid as a broader pointer; the new section just gives the concrete doc behind them. No hybrid duplication.

## Affected Files

| File | Change |
| ---- | ------ |
| `.claude/skills/engineering-workflow/SKILL.md` | Insert new `# Code Format Conventions` top-level section between `SKILL.md:677` (end of `---` separator after Prisma Migration Rules) and `SKILL.md:679` (`# MariaDB Connection Recovery (Docker)`). Total addition: ~12 lines. No other lines touched. |

No other files change. `docs/notes/code-format.md`, `CLAUDE.md`, `AGENTS.md`, and the `add-code-format-rule` skill are untouched.

## Steps

- [x] 1. Create this work log at `docs/superpowers/plans/wire-code-format-into-engineering-workflow-plan.md`.
- [x] 2. In `.claude/skills/engineering-workflow/SKILL.md`, insert the new top-level `# Code Format Conventions` section between the existing `---` at line 677 and `# MariaDB Connection Recovery (Docker)` at line 679, with one blank line of padding on each side.
- [x] 3. Verify the file is well-formed and that the new section appears exactly as drafted, with no other content changed.
- [x] 4. Confirm frontmatter (lines 1-4) is unchanged.
- [x] 5. Confirm no other lines were modified (only the inserted block).

## Risks

- **Section-number/anchor collision** — None. The new section uses `#` and `##` headings that don't collide with any existing heading. (`Grep` for `^# Code Format Conventions` returns zero matches before edit.)
- **Drift between bullet and doc** — The new section tells the agent to read `docs/notes/code-format.md` directly, so the source of truth is the doc, not the bullet. No drift risk.
- **Style drift** — The new text mirrors the existing voice (lowercase bullets, no trailing period, blank-line separation). Verified against `SKILL.md:533-537`.

## Verification Strategy

1. **Read-back diff** — `Read` `.claude/skills/engineering-workflow/SKILL.md` lines 670-695 and confirm the new section appears exactly as drafted, with no other content changed.
2. **Frontmatter intact** — `Read` lines 1-4 and confirm `name: engineering-workflow` and `description:` are unchanged.
3. **Heading inventory** — `Grep` pattern `^# ` and confirm the count of top-level sections increases from 24 to 25, and the new section is in the expected position.
4. **No collateral changes** — `git diff .claude/skills/engineering-workflow/SKILL.md` shows only the inserted block; no other lines modified.
5. **Skill still loads** — Trigger the skill in a fresh session and confirm it is invoked normally. (Optional — only run if a test environment is available.)

## Deviations

None. Implementation matched the plan exactly.

## Verification Results

- `git diff --stat .claude/skills/engineering-workflow/SKILL.md` → 1 file changed, 13 insertions.
- `git diff .claude/skills/engineering-workflow/SKILL.md` → only the inserted block; no other lines modified.
- `Read` lines 1-4 → frontmatter (`name: engineering-workflow`, `description:`) unchanged.
- `Read` lines 675-699 → new `# Code Format Conventions` section appears between the `---` (line 677) and `# MariaDB Connection Recovery (Docker)` (line 692) exactly as drafted.
- `Grep ^# ` → top-level section count went 24 → 25; new section at line 679, between `# Prisma Migration Rules` (line 611) and `# MariaDB Connection Recovery (Docker)` (line 692).
