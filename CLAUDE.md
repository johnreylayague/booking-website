# CLAUDE.md

@AGENTS.md

## Project Root

`D:\Github\booking-website\.claude\worktrees\20-auth-add-user-type-admincustomer-role` is the project root.

## Environment

- **Claude Code** runs on **Windows PowerShell 5.1** (primary).
- Git Bash 5.2 (MINGW64) is also available for POSIX-style scripts.
- OS: Windows 11 Pro.

## Communication Rules (Always Apply)

For every response:

- Answer the user's question first.
- Summarize the concept in plain English.
- Keep responses concise.
- Do not dump information.
- Only expand if the user asks.
- **Summarize when long** — If a response spans more than 3 short paragraphs, end with a brief one-line summary capturing the core answer.
- When explaining code or architecture, always explain:
  - What it does
  - Why it exists
  - The execution flow
- Avoid unnecessary theory.
- Prefer practical explanations over academic ones.
- Use simple language.
- Break complex topics into small steps.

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

| Topic                                           | See                                        |
| ----------------------------------------------- | ------------------------------------------ |
| Tech stack, architecture, folder structure      | `docs/workflow/01-architecture.md`         |
| Form patterns, server actions, schemas, naming  | `docs/workflow/03-developer-guide.md`      |
| Design tokens, visual language                  | `docs/workflow/04-design-system.md`        |
| Frontend UI patterns, accessibility             | `docs/workflow/05-frontend-conventions.md` |
| Backend: server actions, Prisma, error handling | `docs/workflow/06-backend-conventions.md`  |
| Security rules                                  | `docs/workflow/07-security.md`             |
| All docs index                                  | `docs/workflow/09-index.md`                |

## Before You Code

Before any code change, check the relevant `docs/workflow/` doc for current conventions on that topic. Use the table above to find the right doc. Conventions in `docs/workflow/` take precedence over memory or default patterns.

## Security Flag Rules

- **Sensitive files**: `*.env`, `.env.*`, `*.pem`, `*.key`, `credentials.*`, `secrets.*`, `service-account*.json`, etc. — must be in `.gitignore` before commit.
- **Inline secrets**: Hardcoded API keys, tokens, passwords, connection strings with credentials — flag and recommend env vars.
- **Pre-write check**: Before writing a sensitive file, verify `.gitignore` excludes it.
- **Assume-leaked protocol**: If a key was pushed, advise immediate rotation/revocation.
- **AI Restrictions**: No PII. No hardcoded credentials.

## Version Control

- **Show diff on request** — `diff app/layout.tsx` outputs unified diff
- **Focused commits** — Atomic, one purpose per commit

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
- **Quick-ref notes format** — In `docs/notes/*`, use numbered code blocks (`# 1. …`) with inline comments.
- **Project rules** — For code conditionals, check `docs/context/RULES.md`.

### Docs Folder Structure

| Folder                    | Purpose                                                        |
| ------------------------- | -------------------------------------------------------------- |
| `docs/workflow/`          | Architecture, PRD, developer guide, design system, conventions |
| `docs/notes/`             | Quick-reference notes and patterns                             |
| `docs/prisma/`            | Prisma migration and schema docs                               |
| `docs/better-auth/`       | better-auth setup and documentation                            |
| `docs/context/`           | Project-specific rules                                         |
| `docs/fix/`               | Implementation errors and fixes (debug log)                    |

<!-- Superpowers uninstalled — folders kept here for reference only, do not use:
| `docs/superpowers/plans/` | Superpowers implementation plans                               |
| `docs/superpowers/specs/` | Superpowers design specifications                              |
-->

## Skills Routing

<!-- Superpowers uninstalled — routing kept here for reference only, do not use:

### Superpowers skills (`superpowers:*`)

Process/methodology: brainstorming, writing-plans, TDD, debugging, code review. Invoke `superpowers:using-superpowers` first.

-->

### Custom skills (`.claude/skills/*`)

| Skill                    | Trigger                       |
| ------------------------ | ----------------------------- |
| `playwright-testing`     | Browser tests with Playwright |
| `mcp-mysql`              | MySQL/MariaDB operations      |
| `concise-explainer`      | Always active — fires on any question, explanation, learning, debugging, code review, or "what/why/how" prompt. One short paragraph, no headings. |
| `github-repo-operations` | Issues, PRs on private repo   |
| `engineering-workflow` (agent) | Multi-phase ANALYZE → PLAN → IMPLEMENT → VERIFY workflows with persistent memory in `.claude/memory/agent/`. Routes mmx calls via `.claude/skills/mmx/SKILL.md`. |
| `add-code-format-rule`   | Append a new numbered rule section to `docs/notes/code-format.md` using the established don't/do/why template; auto-detects next section number, append-only. |
| `route-trace`            | Brief numbered sequence for a specific URL: browser → middleware → layouts → page, with 1–3 conditional branches at the end. Use when the user asks "what happens if I load X" or "show sequence for X". |

### MMX CLI

Use `.claude/skills/mmx/SKILL.md` when the user mentions `mmx`/`minimax` or requests text chat, image/video generation, speech synthesis, music generation or covers, image understanding, web search, or quota checks.

- **Supported commands**: `text chat`, `image generate`, `video generate`/`task get`/`download`, `speech synthesize`, `music generate`/`cover`, `vision describe`, `search query`, and `quota show`.
- **Agent invocation**: Always pass `--quiet --output json`.
- **Heavy operations**: Run `mmx quota show --quiet --output json` before video or music generation. If `current_interval_remaining_percent` is `0`, report the limit and do not call generation. Prefer `video generate --async`; use `--download` only when the user explicitly wants the file immediately.
- **Output paths**: Save assets under `./tmp/` by default; honor an explicit `--out-dir` or `--out` path.
- **Result handling**: Surface text responses directly, report saved file paths or URLs, summarize key quota fields, and show the top three web-search results unless the user asks for more.
- **Errors**: Exit code `2` means re-check flags and retry once; `3` means ask the user to authenticate; `4` means show remaining quota time; `5` means retry once then report failure; `10` means explain that content was filtered and suggest rephrasing. For other errors, show the last three stderr lines and suggest retrying.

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
- **Web search when uncertain** — Invoke the mmx skill (`.claude/skills/mmx/SKILL.md`) and run `mmx search query --q "..." --quiet --output json`. Surface top 3 results unless the user asks for more.

## Flow Breakdown (Data Flow Trees)

When explaining a feature flow, show **every hop**:

```
[Trigger / UI Event]              ← e.g. "Pay Now button pressed"
  └─ [Handler / Callback]         ← file:line
       └─ [Service / Provider]    ← file:line
            └─ [API / DB call]    ← file:line
                 └─ [Response / State update]  ← file:line
```
