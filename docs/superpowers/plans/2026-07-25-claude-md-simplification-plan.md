# CLAUDE.md Simplification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace ~255-line CLAUDE.md with a ~100-line version that maps detailed topics to `docs/workflow/` instead of duplicating content.

**Architecture:** Replace all expanded sections (tech stack, architecture, folder structure, form conventions, backend conventions) with a "Source of Truth: docs/workflow/" mapping table. Keep only rules that are frequently needed mid-task.

**Tech Stack:** N/A (documentation only)

---

## File to Modify

- `D:\Github\booking-website\.claude\worktrees\2-authentication-v2\CLAUDE.md`

---

## Task 1: Replace CLAUDE.md content

**Files:**
- Modify: `CLAUDE.md` (full file replacement)

- [ ] **Step 1: Read current CLAUDE.md**

Run: Read `CLAUDE.md` in full
Purpose: Verify current content before replacement

- [ ] **Step 2: Write new simplified CLAUDE.md**

Write the complete new file with the following content:

```markdown
.# CLAUDE.md

@AGENTS.md

## Project Root

`D:\Github\booking-website\.claude\worktrees\2-authentication-v2` is the project root.

## Dev Commands

```bash
npm run dev       # Next.js dev server at http://localhost:3000
npm run build     # Production build
npm run start     # Production server
npm run lint      # ESLint checks
npm run format    # Prettier format
npx playwright test              # E2E tests
npx playwright test tests/<file> # Specific test file
```

## Source of Truth: docs/workflow/

Detailed conventions live in `docs/workflow/`. Use this map:

| Topic | See |
|-------|-----|
| Tech stack, architecture, folder structure | `docs/workflow/01-architecture.md` |
| Form patterns, server actions, schemas, naming | `docs/workflow/03-developer-guide.md` |
| Design tokens, visual language | `docs/workflow/04-design-system.md` |
| Frontend UI patterns, accessibility | `docs/workflow/05-frontend-conventions.md` |
| Backend: server actions, Prisma, error handling | `docs/workflow/06-backend-conventions.md` |
| Security rules | `docs/workflow/07-security.md` |
| All docs index | `docs/workflow/09-index.md` |

## Security Flag Rules

- **Sensitive files**: `*.env`, `.env.*`, `*.pem`, `*.key`, `credentials.*`, `secrets.*`, `service-account*.json`, etc. — must be in `.gitignore` before commit.
- **Inline secrets**: Hardcoded API keys, tokens, passwords, connection strings with credentials — flag and recommend env vars.
- **Pre-write check**: Before writing a sensitive file, verify `.gitignore` excludes it.
- **Pre-commit check**: Before `git add` on a new sensitive file, pause and confirm with user.
- **Assume-leaked protocol**: If a key was pushed, advise immediate rotation/revocation.
- **AI Restrictions**: No PII. No hardcoded credentials.

## Version Control

- **Show diff on request** — `diff app/layout.tsx` outputs unified diff
- **Focused commits** — Atomic, one purpose per commit
- **No auto-push** — Never push without explicit user approval
- **Always ask before committing or pushing** — Show diff + commit message first

## Undo Rules

- **Announce scope first** — Before `git restore`, `git reset`, `git clean`, `rm`, etc. State exactly what will be undone, then wait for confirmation.
- **Prefer reversible** — Default to `git revert`, file trash, backup copy over `git reset --hard`, `rm -rf`, force push.

## File Operations

- **CRUD scope is project root** — All file operations MUST happen inside the project root.
- **Outside is read-only by default** — Outside the project root, only Read without approval.
- **Approval required for outside CUD** — Ask before creating, updating, or deleting outside the project root.

## Docs Conventions

- **Markdown files always in a folder** — `docs/<folder>/<file>.md`. Never `docs/<file>.md`.
- **Existing folders take priority** — Check `docs/` first before creating a new folder.
- **No auto-commit docs** — Don't auto-commit `docs/logs/activity-log.md` or any doc files; user reviews and commits.
- **Quick-ref notes format** — In `docs/notes/*`, use numbered code blocks (`# 1. …`) with inline comments.
- **Project rules** — For code conditionals, check `docs/context/RULES.md`.

### Docs Folder Structure

| Folder | Purpose |
|--------|---------|
| `docs/workflow/` | Architecture, PRD, developer guide, design system, conventions |
| `docs/superpowers/plans/` | Superpowers implementation plans |
| `docs/superpowers/specs/` | Superpowers design specifications |
| `docs/notes/` | Quick-reference notes and patterns |
| `docs/prisma/` | Prisma migration and schema docs |
| `docs/better-auth/` | better-auth setup and documentation |
| `docs/context/` | Project-specific rules |

## Skills Routing

### Superpowers skills (`superpowers:*`)
Process/methodology: brainstorming, writing-plans, TDD, debugging, code review. Invoke `superpowers:using-superpowers` first.

### Custom skills (`.claude/skills/*`)

| Skill | Trigger |
|-------|---------|
| `helper` | Open file/folder; `path:line` citations |
| `viewing-file-changes` | Show diffs, worktree changes |
| `explain-concept` | "what is X", "explain X" |
| `playwright-testing` | Browser tests with Playwright |
| `mcp-mysql` | MySQL/MariaDB operations |
| `github-repo-operations` | Issues, PRs on private repo |

### MCP Prerequisites (before ANY app change)
1. **Next.js** — `mcp__next-devtools__nextjs_index` to check runtime state
2. **shadcn/ui** — `mcp__shadcn__*` before adding/modifying components
3. **Prisma** — `mcp__Prisma__*` before migrations, schema changes

## Verification Rules (No Hallucination)

- **Evidence before claims** — Glob/Grep/Read/Bash before stating facts
- **Verify file existence** — Confirm before importing or referencing
- **Quote actual code** — Show file:line for claims
- **Say "I don't know"** — Never guess
- **Find root cause** — Trace errors back to source, don't patch symptoms
- **Web search when uncertain** — Use `mcp__MiniMax__web_search` to verify facts/APIs

## Flow Breakdown (Data Flow Trees)

When explaining a feature flow, show **every hop**:

```
[Trigger / UI Event]              ← e.g. "Pay Now button pressed"
  └─ [Handler / Callback]         ← file:line
       └─ [Service / Provider]    ← file:line
            └─ [API / DB call]    ← file:line
                 └─ [Response / State update]  ← file:line
```
```

- [ ] **Step 3: Verify line count**

Run: `wc -l CLAUDE.md`
Expected: ~100 lines (between 95-110 is acceptable)

- [ ] **Step 4: Verify key sections present**

Run: Grep for these strings in the new file:
- `"Source of Truth: docs/workflow/"` — mapping table
- `"Security Flag Rules"` — security rules section
- `"Version Control"` — version control section
- `"Undo Rules"` — undo rules section
- `"File Operations"` — file ops section
- `"Docs Conventions"` — docs section
- `"Skills Routing"` — skills section
- `"Verification Rules"` — verification section

Expected: All 8 sections found

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md
git commit -m "refactor: simplify CLAUDE.md with docs/workflow mapping table

Replace ~255-line CLAUDE.md with ~100-line version that maps detailed
conventions to docs/workflow/ instead of duplicating content.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```
```

---

## Spec Coverage Check

- [x] Replace tech stack/architecture sections with mapping table — Task 1, Step 2
- [x] Remove duplicate form conventions — Task 1, Step 2
- [x] Remove duplicate backend conventions — Task 1, Step 2
- [x] Keep Security Flag Rules directly — Task 1, Step 2
- [x] Keep Version Control, Undo Rules directly — Task 1, Step 2
- [x] Keep Docs Conventions, Skills Routing, Verification Rules — Task 1, Step 2
- [x] Trim Docs Folder Structure table — Task 1, Step 2
- [x] Remove vague General Principles, Code Quality sections — Task 1, Step 2
- [x] Remove redundant Installation Rules — Task 1, Step 2
- [x] Remove AI Restrictions (absorbed into Security Flag Rules) — Task 1, Step 2
- [x] Line count target ~100 lines — Task 1, Step 3

**No gaps found.**
