# CLAUDE.md

@AGENTS.md

## Project Root

`D:\Github\booking-website\.claude\worktrees\20-auth-add-user-type-admincustomer-role` is the project root.

## Environment

- **Claude Code** runs on **Windows PowerShell 5.1** (primary).
- Git Bash 5.2 (MINGW64) is also available for POSIX-style scripts.
- OS: Windows 11 Pro.

## Response Style — Talk Like a Human

Respond like a normal person, not like a chatbot.

- Use simple, easy words.
- Keep it short.
- Get to the point.
- Don't over-explain unless I ask.
- Skip filler and formal phrasing.
- Explain tech in plain terms.
- If something's unclear, ask me.
- Stick to what I asked.
- Be natural and conversational.

This sits alongside (not above) the **Communication Rules** below — same goal of "concise", just framed casually.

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

## Security Flag Rules

- **Sensitive files**: `*.env`, `.env.*`, `*.pem`, `*.key`, `credentials.*`, `secrets.*`, `service-account*.json`, etc. — must be in `.gitignore` before commit.
- **Inline secrets**: Hardcoded API keys, tokens, passwords, connection strings with credentials — flag and recommend env vars.
- **Pre-write check**: Before writing a sensitive file, verify `.gitignore` excludes it.
- **Assume-leaked protocol**: If a key was pushed, advise immediate rotation/revocation.
- **AI Restrictions**: No PII. No hardcoded credentials.

## Version Control

- **This is a git worktree** — All `git`, `npm`, `npx`, and other commands run from this project folder only.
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

| Folder              | Purpose                                                        |
| ------------------- | -------------------------------------------------------------- |
| `docs/workflow/`    | Architecture, PRD, developer guide, design system, conventions |
| `docs/notes/`       | Quick-reference notes and patterns                             |
| `docs/prisma/`      | Prisma migration and schema docs                               |
| `docs/better-auth/` | better-auth setup and documentation                            |
| `docs/context/`     | Project-specific rules                                         |
| `docs/fix/`         | Implementation errors and fixes (debug log)                    |

### Key docs (entry points)

- `docs/workflow/folder-structure.md` — annotated folder tree, `app/` route groups, per-role subtrees.
- `docs/workflow/codebase-overview.md` — tech stack, layered architecture, domain modules, auth/RBAC, dev commands.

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

| Skill                          | Trigger                                                                                                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `playwright-testing`           | Browser tests with Playwright                                                                                                                                    |
| `mcp-mysql`                    | MySQL/MariaDB operations                                                                                                                                         |
| `github-repo-operations`       | Issues, PRs on private repo                                                                                                                                      |
| `engineering-workflow` (agent) | Multi-phase ANALYZE → PLAN → IMPLEMENT → VERIFY workflows with persistent memory in `.claude/memory/agent/`. Routes mmx calls via `.claude/skills/mmx/SKILL.md`. |
| `new-worktree`                 | Create a new git worktree via `/new-worktree <branch-name>` (slash command only, not auto-loaded)                                                                |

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
