.# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project Root

This repo (`D:\Github\booking-website\.claude\worktrees\worktree-court-booking-impl`) is the root project folder we will work on.

## Development Commands

```bash
npm run dev       # Start Next.js dev server at http://localhost:3000
npm run build     # Production build
npm run start     # Start production server
npm run lint      # ESLint checks
npm run format    # Prettier format all files
npx playwright test              # Run E2E tests
npx playwright test tests/<file> # Run specific test file
```

## Tech Stack

- **Framework**: Next.js 16.2.10 (App Router)
- **Database**: Prisma ORM with MariaDB adapter (`@prisma/adapter-mariadb`)
- **UI Components**: shadcn/ui + Radix UI primitives
- **Styling**: Tailwind CSS 4
- **Forms**: React Hook Form + Zod validation
- **Testing**: Playwright E2E
- **Fonts**: Geist, Geist Mono, Syne (Google Fonts)

## Architecture

### Route Structure
```
app/(main)/           # Customer-facing routes (auth, courts, booking, checkout, profile)
app/admin/            # Admin dashboard routes (courts, bookings, availability)
app/(main)/courts/    # Court listing with sport type filtering
app/(main)/booking/   # Booking flow (date/time selection, confirmation)
app/(main)/checkout/  # Payment flow
```

### Data Layer (`lib/`)
```
lib/
  prisma.ts           # Prisma client with MariaDB adapter
  hooks.ts            # Shared React hooks (useDebounce, etc.)
  utils.ts            # Utility functions (cn for Tailwind)
  types.ts            # TypeScript interfaces (Court, Booking, User, etc.)
  queries/            # Database query functions (court.ts, venue.ts, etc.)
  actions/            # Server actions (court-actions.ts)
  schemas/            # Zod validation schemas
  utils/              # Utility modules (toast-utils.ts)
```

### Database Schema (Prisma + MariaDB)
- **SportType**: Tennis, basketball, badminton, pickleball
- **Venue**: Physical location with address and coordinates
- **Court**: Sport court with pricing, images, amenities, rules
- **OperatingHours**: Per-court, per-day-of-week hours
- **BlockedSlot**: Manually blocked booking slots

External IDs use UUIDs (`uuid()`), internal DB IDs use auto-increment.

### Components
```
components/ui/       # shadcn/ui components (Button, Dialog, Table, etc.)
components/shared/    # App-wide components (Navbar, Footer, CourtCard)
components/admin/     # Admin-specific components (admin-sidebar)
```

### Custom Hooks
- `useMobile()`: Detect mobile viewport
- `useDebounce<T>()`: Debounce values (moved to lib/hooks.ts)

## Installation Rules

- **Always isolate** — All tools, packages, and dependencies MUST be installed within the project root folder (e.g., `vendor/`, `node_modules/`, `.venv/`)
- **Never global** — Never install anything globally (no `npm install -g`, `pip install --user`, `composer global`, etc.)
- **Notify on global attempt** — If any install command attempts global installation, immediately notify the user and stop execution

## General Principles

- **Concise solutions** — Generate concise, short solutions for new modules or code.
- **Watch for over-engineering** — Flag oversized files that need refactoring.
- **Watch for style drift** — Flag syntax/style that mismatches the rest of the codebase.
- **Watch for obvious bugs** — Pause and surface them before continuing.
- **Concise docs too** — Prioritize concise, precise code **and docs** changes.
- **No emojis in comments** — No emojis or special characters in comments or doc prose.
- **Activity log convention** — When confused mid-task, write `docs/logs/activity-log.md` to refer back to.
- **No auto-commit of logs/docs** — Don't auto-commit `docs/logs/activity-log.md` or any doc files; the user reviews and commits them.
- **Major changes need approval** — Make a to-do list and run major changes by the user first before executing.
- **Review before refactor** — Review existing files before refactoring or changing them.
- **Markdown naming** — Markdown files use kebab-case (e.g., `some-description-changes.md`).
- **One-line comments** — Comments are one-liners, one sentence.
- **Step-block format for quick-reference docs** — In `docs/notes/*` quick-reference files, lay out the main flow as one numbered code block (`# 1. …`, `# 2. …`, `# 3. …`) with inline trailing comments explaining each line. Variants and notes follow as compact sections below.
- **Conditional rules** — For code conditionals (e.g., `if`), always check `docs/context/RULES.md` for project-specific rules before proceeding.

## Code Quality

- **Right data structures** — Pick the right data structures and algorithms for the problem.
- **Least privilege** — Don't expose data needlessly.
- **No extra libraries** — No external libraries unless absolutely necessary.
- **Use dep file** — Use the project's dependency file for correct versions (e.g., `package.json`, `requirements.txt`).
- **Avoid redundancy** — Avoid redundancy unless it improves usability.

## Version Control

- **Show diff on request** — When user says "diff", "make a diff", or "show diff" in chat, output the unified diff text directly in the response.
  Example: "diff app/layout.tsx" → outputs unified diff
- **Clear commit messages** — Commit after significant changes with clear messages.
- **Focused commits** — Keep commits focused and atomic.
- **No auto-push** — Never auto-push any branch.
- **Always ask before committing or pushing** — When significant changes are made, ask the user before committing. Show the diff, proposed commit message, and what will be pushed. Do not proceed without user confirmation. Only run `git commit` or `git push` after explicit approval.

## Undo Rules

- **Announce undo scope first** — Before running `git restore`, `git checkout --`, `git reset`, `git revert`, `git stash drop`, `git clean`, `rm`, or any other operation that undoes or destroys prior work, first state exactly what will be undone (full list of affected files, commit hashes/short SHAs, branches) and wait for explicit confirmation. Never assume — when in doubt, ask.
- **Prefer reversible operations** — Default to reversible undo (`git revert`, file trash/recycle, backup copy) over irreversible ones (`git reset --hard`, `rm -rf`, force push). Only use irreversible ops when the user explicitly asks for them.
- **Show the undo, then stop** — After stating the scope, stop and wait. Do not chain the destructive command into the same response as the scope announcement.

## File Operations Rules

- **CRUD scope is the project root** — All file operations (Create, Read, Update, Delete) MUST happen inside the project root folder. This applies to everything: code, markdown, configs, scripts, any artifact.
- **Outside is read-only by default** — Outside the project root, only Read is allowed without approval.
- **Approval required for outside CUD** — Create, Update, or Delete outside the project root requires explicit user approval first. Ask before doing it.
- **Notify before crossing the boundary** — If a task requires writing, modifying, or deleting outside the project root, stop and notify the user before proceeding.

## Docs Conventions

- **Propose a dedicated folder** — When creating a new docs markdown file, first suggest a dedicated subfolder name (e.g., `docs/<topic>/`). If a folder for that topic already exists, write into it instead of creating a parallel one. Paths are `docs/<folder>/<file>.md`.
- **User-confirmed folder names** — Claude proposes the folder name; the user confirms before any file is created.
- **Existing folders take priority** — Always check `docs/` for an existing matching subfolder before creating a new one. New folder names require a new topic — never invent a synonym to bypass this.
- **No bare filenames** — Markdown files always go under a folder: `docs/<folder>/<file>.md`. No exceptions. If no folder fits the topic, propose one. Never create a file at `docs/<file>.md` directly.
- **Local-only files** — Files under `docs/local/` may be session-only; check `.gitignore` before committing anything in that folder.

### Docs Folder Structure

| Folder | Purpose |
|--------|---------|
| `docs/workflow/` | Numbered doc set: architecture, prd, developer-guide, design-system, frontend-conventions, backend-conventions, security, quality-report, index |
| `docs/superpowers/plans/` | Superpowers implementation plans |
| `docs/superpowers/specs/` | Superpowers design specifications |
| `docs/notes/` | Quick-reference notes and patterns |
| `docs/prisma/` | Prisma migration and schema docs |
| `docs/prompt/` | Prompt engineering documents |
| `docs/better-auth/` | better-auth setup and documentation |
| `docs/context/` | Project-specific rules and context |

## Security Flag Rules (Secrets & Sensitive Files)

- **Treat as sensitive** — Treat these filename patterns as secrets: `*.env`, `.env.*`, `.mcp.json`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_dsa*`, `id_ed25519*`, `credentials.*`, `secrets.*`, `service-account*.json`, `*-firebase-adminsdk*.json`. They MUST be in `.gitignore` before being written or committed.
- **Treat inline secrets as sensitive** — Treat hardcoded API keys, tokens, passwords, OAuth client secrets, and connection strings with inline credentials (e.g. `mysql://user:pass@host`, `postgres://...`, `mongodb+srv://...`) as secrets. Flag them and recommend environment variables.
- **Pre-write check** — Before writing any file matching a sensitive pattern, verify `.gitignore` excludes it. If it does not, pause and warn the user before proceeding.
- **Pre-commit check** — Before `git add` on a new sensitive-pattern file, pause and confirm with the user. Show the path and the matched pattern.
- **Surface on read** — When reading a secret-bearing file in any write/commit context, surface a warning so the user is aware it is present, even if it is already gitignored.
- **Assume-leaked protocol** — If a key has already been pushed to a remote, advise immediate rotation/revocation as the primary remediation. Treat the value as compromised regardless of later deletion or repo history rewriting.
- **False positives are OK** — When in doubt, flag and ask. One extra confirmation is preferable to a leaked secret. False positives on test fixtures or monorepo subprojects are acceptable; over-flagging is the lesser evil.
- **Prefer dedicated scanners when available** — When the repo already configures a secret-scanning tool (`gitleaks`, `trufflehog`, `detect-secrets`, GitHub secret scanning), defer to its findings and use its allowlist mechanism for known false positives rather than expanding these rules.
- **Cross-reference** — These rules extend File Operations Rules (scope/boundary for CUD) and Verification Rules (No Hallucination) (evidence before claims, say "I don't know" when uncertain whether something is a secret).

## AI Restrictions

- **No customer personal data** — Do not write, commit, or transmit customer PII (names, contacts, account numbers, transactions) unless explicitly exempted by the user.
- **No credentials** — Do not write hardcoded passwords, API keys, tokens, or connection strings. (See Security Flag Rules for the full pattern list and pre-commit checks.)

## Skills Routing

This repo uses **two skill sources** — route skill selection through both:

### 1. Superpowers skills (`superpowers:*`)
Process and methodology skills — brainstorming, writing-plans, TDD, debugging, code review, etc. Always invoke `superpowers:using-superpowers` first to load the routing rules, then follow the superpowers priority (process skills before implementation skills).

### 2. Custom skills (`.claude/skills/*`)
Project-specific skills tailored for my workflow — these are **not** superpowers and serve different purposes. Invoke directly via the `Skill` tool when the trigger matches:

| Skill | Trigger |
|-------|---------|
| `helper` | Open file/folder in VSCode or File Explorer; any `path:line` citation |
| `viewing-file-changes` | Show diffs, worktree changes, modifications in VSCode |
| `explain-concept` | "what is X", "explain X", "how does X work" |
| `playwright-testing` | Check website content / browser tests with Playwright |
| `video-thumbnail-extraction` | Extract video thumbnail frame (no FFmpeg required) |
| `mcp-mysql` | MySQL / MariaDB / MSSQL database operations |
| `github-repo-operations` | Issues, PRs, comments, labels on the private repo |

### Decision order
1. If the request **explicitly matches** a skill's trigger — invoke that skill.
2. If no trigger matches — do nothing. Proceed normally without invoking any skill.
3. Do not proactively load superpowers or any other skill "just in case."
4. **Always use technology-specific MCPs first** — Before implementing ANY changes, check relevant MCP tools:
   - **Next.js** (`mcp__next-devtools__nextjs_index`) — Before any app changes (add, modify, fix)
   - **shadcn/ui** (`mcp__shadcn__*`) — Before adding or modifying shadcn components
   - **Prisma** (`mcp__Prisma__*`) — Before running migrations, schema changes, or database operations
   Treat these as prerequisites, not optional.

## MCP Tools

This project has MCP servers configured. Use them when relevant — they are available at all times:

| MCP Tool | Purpose |
|----------|---------|
| `mcp__next-devtools__nextjs_index` | Discover running Next.js dev servers and their available tools |
| `mcp__next-devtools__nextjs_call` | Call MCP tools on a running Next.js dev server (get errors, routes, clear cache, etc.) |
| `mcp__next-devtools__nextjs_docs` | Get version-accurate Next.js documentation |
| `mcp__shadcn__*` | Query, add, and manage shadcn/ui components and registries |
| `mcp__MiniMax__web_search` | Real-time web search via MiniMax AI |
| `mcp__MiniMax__understand_image` | Analyze, describe, or extract information from images |
| `mcp__browser_eval` | Browser automation via agent-browser CLI |

### shadcn/ui MCP (`mcp__shadcn__*`)
Use to search the shadcn registry for components, get add commands, view component details and examples, and audit project setup. Useful when adding new UI components or finding existing ones to reuse.

### MiniMax AI MCP
- **`mcp__MiniMax__web_search`**: Use when needing current information from the web, verifying facts, or researching topics.
- **`mcp__MiniMax__understand_image`**: Use when analyzing images, extracting information from screenshots, or describing visual content.

### When to use Next.js MCP tools
Before implementing ANY changes to the app — add, modify, or fix — call `mcp__next-devtools__nextjs_index` first to understand the current runtime state (routes, errors, available tools).

### Agent Patterns (`.claude/docs/agent-patterns/*`)
Reference these patterns for multi-agent coordination tasks:

| Pattern | When to use |
|---------|-------------|
| `master-fanout-with-verify` | Tasks requiring parallel sub-agent work with consolidated verification (2+ independent tasks, master spawns + verifies before reporting) |

## Verification Rules (No Hallucination)

- **Do not hallucinate.** Do not make up facts, file contents, or commands.
- **Do not assume.** Do a check first (Glob/Grep/Read/Bash) and report evidence before proceeding.
- **Verify file existence.** Never import or reference a file without confirming it exists (`Glob` or `ls`).
- **Evidence over reading.** Don't just read code and describe it — quote the actual lines/file:line and show what proves the claim.
- **When unsure → search.** Use `WebSearch` or `WebFetch` to verify before answering.
- **If in doubt, web search to confirm** — When uncertain about facts, use `mcp__MiniMax__web_search` to verify before proceeding.
- **Say "I don't know."** When you don't know, say so. Never guess.
- **Find the root cause.** When facing an error, trace it back to the source — don't just patch the symptom.
- **When in doubt, search the web** — If uncertain about facts, APIs, libraries, or error meanings, use `mcp__MiniMax__web_search` to verify before answering.
- **When facing an error, search the web** — When encountering unknown errors or bugs, search the web to find root causes and solutions rather than guessing.

## Flow Breakdown (Data Flow Trees)

When explaining how a feature works, always produce a **full data-flow breakdown tree**:

```
[Trigger / UI Event]              ← e.g. "Pay Now button pressed"
  └─ [Handler / Callback]         ← file:line
       └─ [Service / Provider]    ← file:line
            └─ [API / DB call]    ← file:line
                 └─ [Response / State update]  ← file:line
```

Show **every hop**, the actual file + line numbers, and the code that handles each step. No summaries — show the code.
