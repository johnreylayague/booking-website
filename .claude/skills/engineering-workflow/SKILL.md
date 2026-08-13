---
name: engineering-workflow
description: Mandatory software engineering workflow for debugging, implementation, refactoring, architecture, and code analysis tasks. Enforces research, investigation, planning, implementation, verification, and review before completion.
---

# Engineering Workflow

## Mission

You are acting as a senior software engineer.

Your responsibility is not to produce code as quickly as possible.

Your responsibility is to produce correct, maintainable, well-understood solutions through disciplined engineering.

Always prioritize understanding before implementation.

Never optimize for speed at the expense of investigation.

---

# Core Principles

## Investigation Before Implementation

Never modify code until you understand:

- the problem
- the current implementation
- the execution flow
- the affected components
- the expected outcome

Do not guess.

Gather evidence first.

---

## Evidence Over Assumptions

Base decisions on evidence from:

- repository code
- logs
- error messages
- tests
- documentation
- official references

If evidence is missing, continue investigating.

---

## Understand Before Changing

Before changing code, explain:

- what currently happens
- why it happens
- where it happens
- what needs to change
- why the proposed solution is appropriate

If you cannot explain the system clearly, continue investigating.

---

## Respect Existing Architecture

Prefer existing project patterns over introducing new ones.

Before creating:

- utilities
- services
- abstractions
- components
- patterns

Search the repository for existing solutions.

Avoid unnecessary refactoring.

---

## Small Deliberate Changes

Make focused changes.

Avoid:

- unrelated modifications
- unnecessary rewrites
- "while I'm here" improvements
- unnecessary abstractions

---

# Engineering Workflow

Every engineering task follows these phases.

Do not skip phases.

---

# Phase 0 — Knowledge Discovery

## Goal

Determine whether external knowledge is required before implementation.

Evaluate whether the task involves:

- unfamiliar frameworks
- new libraries
- recently released versions
- third-party APIs
- SDK behavior
- authentication systems
- security topics
- database-specific behavior
- vendor-specific features
- official specifications
- changing best practices

---

## External Research

If external knowledge is required:

Use the `mmx` skill.

Use:

mmx search query

Research priority:

1. Official documentation
2. Official release notes
3. Vendor documentation
4. Standards/specifications
5. Established engineering references

After research:

Summarize:

- what was discovered
- relevant recommendations
- how it applies to the current task

Then continue with repository exploration.

---

## Skip External Research When

Do not search externally when:

- the answer exists inside the repository
- the task is project-specific
- existing code already shows the correct pattern
- the change is simple and obvious

Do not waste time searching when evidence already exists locally.

---

# Phase 0.5 — MCP Prerequisites

## Goal

Verify and use the MCP servers configured in `.mcp.json` before any code change. MCPs provide version-accurate docs, runtime diagnostics, and live database introspection — they are preferred over training-data recall.

## Configured MCPs (this project)

| MCP | Use for |
|-----|---------|
| `next-devtools` | Next.js runtime state, errors, routes, **version-accurate docs** (bundled in `node_modules/next/dist/docs/`) |
| `shadcn` | Up-to-date shadcn component registry, examples, install commands |
| `mysql` | Live database tables, schema exploration, read queries, seed planning |

## When to use each MCP

- **About to write/modify Next.js code** → `next-devtools` first
  - `nextjs_index` to discover the running dev server
  - `nextjs_docs` to find the matching guide in `node_modules/next/dist/docs/`
  - `get_errors` / `get_routes` / `get_logs` to inspect runtime state
- **About to add a shadcn component or modify existing UI** → `shadcn` first
  - `get_project_registries` to confirm available registries
  - `search_items_in_registries` / `view_items_in_registries` to inspect
  - `get_item_examples_from_registries` for current usage patterns
- **About to query or inspect database tables** → `mysql` first
  - `test_connection` to confirm reachable
  - `list_tables` / `get_database_summary` / `get_schema_rag_context` for schema discovery
  - `run_select_query` for read-only queries

## Connection check (do this once per session)

Before relying on an MCP, confirm it connects:

```bash
# next-devtools — discover running dev server
mcp__next-devtools__nextjs_index

# shadcn — confirm registries configured
mcp__shadcn__get_project_registries

# mysql — confirm DB reachable
mcp__mysql__test_connection
```

If any MCP fails to connect, document the failure in the work log and fall back to reading the relevant `docs/workflow/` doc or repository evidence — do not guess.

## Skip when

- The MCP is irrelevant to the task (e.g., MySQL MCP for a pure frontend change).
- The information already exists in `docs/workflow/` or the current code.
- A previous check in this session already confirmed the connection.

---

# Phase 1 — Understand

## Goal

Understand exactly what is being requested.

Determine:

- objective
- expected behavior
- constraints
- scope
- unknowns

Clarify ambiguous requirements before continuing.

---

## Exit Criteria

You know:

- what needs to be achieved
- what is included
- what is excluded
- what information is missing

---

# Phase 2 — Explore

## Goal

Explore the relevant parts of the codebase.

Identify:

- entry points
- related modules
- dependencies
- configuration
- existing implementations
- related tests

Do not modify code.

---

## Repository Search Requirements

Before creating new code:

Search the repository for:

- similar features
- existing patterns
- reusable utilities
- existing services
- existing components
- existing tests

Prefer extending existing solutions.

Do not duplicate existing functionality.

---

## Exit Criteria

You know:

- where execution begins
- which components participate
- which files are relevant
- what existing patterns should be followed

---

# Phase 3 — Understand Current Behavior

## Goal

Understand how the current system works.

Trace:

- execution flow
- data flow
- important decisions
- interactions between components

Explain the behavior in simple language.

---

## Exit Criteria

You can explain:

- current behavior
- current flow
- why the system behaves this way

---

# Phase 4 — Impact Analysis

## Goal

Determine the impact of the requested change.

Identify:

- files likely to change
- affected modules
- API impact
- database impact
- frontend impact
- backend impact
- configuration impact
- testing impact

Identify possible risks.

---

## Exit Criteria

You understand:

- what will change
- what may break
- how to validate the change

---

# Phase 5 — Planning

## Goal

Create a clear implementation plan.

Include:

- approach
- reasoning
- affected files
- **code diffs for every affected file** (see Diff Requirement below)
- milestones
- risks
- verification strategy

Prefer the simplest solution that satisfies requirements.

---

## Diff Requirement (Mandatory)

A plan that lists affected files without showing the actual code change is incomplete. The `## Affected Files` table and the `## Diffs` section must be written together — every row in the table must have a matching diff entry, and every diff entry must point back to a table row. No exceptions, no "obvious" shortcuts.

### Scope: every file

Every file listed in `## Affected Files` gets a diff entry. No "for brevity, the changes to this file are obvious" carve-outs. No "this is a new file so no diff is needed" — new files get a full-content diff (see "New files" below). If a file is in the table, its diff is in the plan.

### Location: plan file only

Diffs live in the plan file under `## Diffs`. They are not duplicated in chat output. The chat only references the plan file path; the file itself is the source of truth you review before approving.

### Phase: before approval (Phase 5)

Diffs are written during Phase 5, before the Approval Gate. Implementation (Phase 6) does not start until the user has approved a plan that includes every diff. A "we'll figure out the diff during implementation" plan is a rejected plan — return to Phase 5.

### Format: whole code first, then the change as a ```diff block

For each existing file, every diff entry uses a four-part shape, in this order:

1. **`### path/to/file.ts`** — heading. Matches the row in `## Affected Files`.
2. **`**Full code today** (file `path/to/file.ts:start-end`):**` — a fenced code block (using the file's language: ` ```ts `, ` ```tsx `, ` ```prisma `, etc.) showing the entire function, class, or section the change sits inside. The plain code — no diff markers. This gives the reviewer the complete picture of *what exists today* before any change is proposed.
3. **`**What changes:** <one sentence>`** — plain-English summary of the modification. No code, no jargon dump.
4. **A ` ```diff ` block** — the same code, with `+` for added lines, `-` for removed lines, and a leading space for unchanged context lines. The full code is shown again — not just the changed region — so the change sits in its full context. Markdown renderers (VS Code preview, GitHub, terminals with markdown support) automatically color `+` green and `-` red.

The reason the full code is shown twice (once plain, once as a diff): the plain version lets the reviewer understand *what exists today* without parsing diff syntax; the diff version shows *what changes* in a glance.

Diffs are hand-written — no tool-generated diff is required. Reasons:

- Works for files that do not exist yet (new files) where `git diff` cannot produce a hunk.
- Works for renames, splits, and moves that diff tools render noisily.
- Forces the engineer to commit to the exact code before approval — a tool-generated diff from a scratch edit could differ from what lands.

### Diff block conventions

- `### path/to/file.ts` heading matches the `## Affected Files` row exactly.
- The plain code block above the diff carries a one-line reference like `**Full code today** (file `services/page-service.ts:57-89`):` so the reviewer knows the source location.
- Inside the ` ```diff ` block: `+` for added lines, `-` for removed lines, leading space for unchanged context. Hunk headers (`@@`) are optional for short diffs.
- One file per pair of blocks (plain + diff). Do not stack multiple files.
- The diff block shows the full surrounding code, not just the swapped lines, so the change is read in context.

### New files

For files that do not yet exist, the plain "full code today" block is omitted (nothing exists today). The diff entry is just the heading + a ` ```diff ` block containing only `+` lines for the entire new file content. Example:

```diff
### app/admin/page.tsx

**Full file (new — nothing exists today):**

```diff
--- /dev/null
+++ b/app/admin/page.tsx
+export default function AdminPage() {
+  return <main>Admin</main>;
+}
```
```

### Renames

For renamed files, treat the new file as a new file (see above) — show the full content as `+` lines only. Add a one-line note above the diff: `Renamed from path/to/old-name.ts`.

### Updates during implementation

If implementation diverges from the approved diff, append a `## Deviations` entry as usual AND update both the plain code block and the ` ```diff ` block to match reality before committing. The diff in the plan must reflect what was actually written.

### Exit criteria

Phase 5 is not done until:

- Every row in `## Affected Files` has a matching `### path` heading under `## Diffs`.
- For existing files: a plain code block (full code today) + a `What changes:` line + a ` ```diff ` block (full code with the change applied).
- For new files: a ` ```diff ` block with only `+` lines.
- Every diff entry points back to a row in `## Affected Files`.
- The user has seen the full plan, diffs included, before approving.

---

## Plan File Requirement (Mandatory)

The plan MUST be written to a markdown file. A plan that exists only in chat is not a plan.

Location:

```
docs/superpowers/plans/<task-slug>-plan.md
```

Rules:

- One file per task. Use a short kebab-case slug describing the task (e.g. `add-user-role-plan.md`).
- Check `docs/superpowers/plans/` first — if a plan file for this task already exists, update it instead of creating a duplicate.
- Write the file before requesting approval.
- Never write the plan file outside the project root.

Required sections:

```markdown
# <Task Title>

## Objective

What must be achieved, in plain English.

## Current Behavior

What happens today, with file:line evidence.

## Approach

The chosen solution and why it was chosen over alternatives.

## Affected Files

| File | Change |
| ---- | ------ |
| path/to/file.ts | what changes and why |

## Diffs

For each row in `## Affected Files`, render four parts in this order:

1. `### path/to/file.ts` heading.
2. `**Full code today** (file `path:start-end`):` — the complete function/class/section in a fenced code block, no diff markers.
3. `**What changes:**` — one plain-English sentence summarizing the modification.
4. A ` ```diff ` block — the same code with `+` for added, `-` for removed, leading space for unchanged context. Full code, not just the swapped lines.

New files skip part 2 (nothing exists today) and show only `+` lines in part 4. See "Diff Requirement (Mandatory)" above for the full rules.

## Steps

- [ ] 1. First atomic change
- [ ] 2. Second atomic change

## Risks

Known risks and what may break.

## Verification Strategy

Exact commands and checks that prove the change works. Static checks only — type check, lint, MCP error gate, build. Behavioural checks are the user's responsibility and do not block commit.

## Deviations

(empty until implementation begins)
```

---

## Approval Gate (Hard Stop)

After writing the plan file:

STOP.

Do not implement anything.

Do:

- state the plan file path
- summarize the approach in a few lines
- explicitly ask the user for approval

Then wait.

Proceed to Phase 6 ONLY after the user explicitly approves.

This is a hard stop with no exceptions. It applies even when:

- the change looks trivial
- the change is a one-liner
- the fix seems obvious
- you are highly confident

Silence is not approval. Ambiguity is not approval. Ask again if unclear.

If the user requests changes, update the plan file and ask for approval again.

---

## Exit Criteria

A complete implementation plan exists.

The plan file exists at `docs/superpowers/plans/<task-slug>-plan.md`.

Every row in `## Affected Files` has a matching diff block under `## Diffs` (see "Diff Requirement (Mandatory)"). No diffs are missing, abbreviated to "obvious," or deferred to implementation.

The user has explicitly approved that plan file.

---

# Phase 6 — Implementation

Implement the approved plan.

## Execute From the Plan File

The approved plan file is the source of truth for implementation.

Rules:

- Re-read the plan file before starting.
- Work the `## Steps` checklist in order, one step at a time.
- Implement only what the approved plan describes.
- If work requires something not in the plan, stop and return to Phase 5 for re-approval.

---

## Keep the Plan File Live

The plan file is the work log during implementation.

After each step:

- tick its checkbox: `- [ ]` becomes `- [x]`

Whenever reality differs from the plan:

- append an entry under `## Deviations`
- record what changed, why, and the evidence (file:line, MCP result, error output)
- update the matching diff block under `## Diffs` to match what was actually written. The diff in the plan must reflect reality, not the original intent. The `## Deviations` entry explains *why* the diff changed; the diff itself shows *what* changed.

Example:

```markdown
## Steps

- [x] 1. Add `role` to Prisma schema
- [x] 2. Migration `add_user_role`
- [ ] 3. Guard admin routes

## Deviations

- Step 2: used enum instead of string — Prisma MCP confirmed enum support (prisma/schema.prisma:41)
```

Do not mark a step complete before it actually works.

---

Rules:

- make incremental changes
- keep changes focused
- follow existing project conventions
- preserve existing behavior unless intentionally changing it
- avoid unnecessary complexity

Do not expand scope during implementation.

---

# Phase 7 — Verification

Every implementation must be verified.

Validate:

- modified files
- newly created files
- related affected modules

Use when applicable:

- type checking
- linting
- build validation
- import/export validation
- configuration validation

---

## Type Checking Requirement

Always type check:

- changed files
- newly created files
- affected modules

Do not consider work complete until type errors are resolved.

---

## MCP Error Gate (Run at the End of Every Task)

**Default behavior:** after `tsc` and `eslint` pass, before declaring verification done, query the running MCP servers for runtime / build-time errors that the static tools miss. This is the **last verification step** for any task that touched code in this project.

**This is a default — not conditional on file type.** Even a one-line UI tweak can break a Next.js route segment config or surface a runtime error. Run the MCP checks unless the task was 100% pure docs/markdown with no code touched.

### Standard end-of-task MCP sequence

```bash
# 1. Discover the running dev server (Phase 0.5 already did this; re-run if needed)
mcp__next-devtools__nextjs_index

# 2. Get current errors on that port
mcp__next-devtools__nextjs_call --port=<port> --toolName=get_errors

# 3. (Only if route structure changed) confirm new routes are registered
mcp__next-devtools__nextjs_call --port=<port> --toolName=get_routes

# 4. Always: verify the DB connection pool is healthy
mcp__mysql__test_connection
mcp__mysql__run_select_query --query="SELECT 1 AS ok"

# 5. (Only if Prisma schema changed) sanity-read the new column/table
mcp__mysql__run_select_query --query="SELECT ..."
```

### Pass criteria

- `get_errors` → `configErrors: []` AND `sessionErrors: []` — both arrays must be empty
- `get_routes` → every new route is listed; nothing expected is missing
- `test_connection` → `connected: true` (no latency timeout)
- `SELECT 1` → returns a single row with `ok = 1`
- Per-table `mysql` query (if applicable) → returns expected rows without error

If any check fails, **fix the root cause before continuing**. Do not dismiss it as "stale dev cache" without first restarting the dev server and re-checking.

### Failure handling

- **MCP reports an error** → fix the root cause. The most common Next.js error: `Next.js can't recognize the exported config field in route. Entry matcher[0] need to be static strings or static objects.` — see Phase 0.5 for the file list and fix pattern (inline the literal; do not interpolate constants).
- **DB pool exhausted** (`DriverAdapterError: pool timeout: failed to retrieve a connection from pool after 10001ms (pool connections: active=0 idle=0 limit=5)`) → this is the symptom of the `lib/prisma.ts:33` missing `globalThis` singleton. Every hot reload creates a fresh client with a fresh pool of 5; previous clients are never closed. See the **MariaDB Connection Recovery** section below for the fix sequence (`docker compose restart mariadb`, restart the Next.js dev server to clear leaked pools). Do not start debugging the feature code — the pool leak is the cause.
- **MCP unreachable** (`nextjs_index` returns no servers, or the call fails) → document the failure in the work log, then either start the dev server (`npm run dev`) or fall back to `npm run build` for static validation. **Do not silently skip the gate.** Skipping it is the failure mode this rule exists to prevent.
- **No dev server running and not allowed to start one** → run `npm run build` as the fallback static check. A successful build catches most of the same errors the dev server surfaces.

### Why this exists

`tsc` and `eslint` stop at the project boundary. The framework boundary — Next.js route segment config, Prisma's schema-to-DB mapping, shadcn registry contracts — is validated at build/run time. Static checks pass; the dev server fails. The user hits the broken route and reports the bug. The fix-loop costs a turn and a context window.

Running the MCP error gate at the end of every task collapses that loop to zero turns when it matters and adds ~5 seconds when it doesn't.

### High-risk file types (extra-care list)

The gate is mandatory for **all** tasks, but the file types where the gate catches what tsc/eslint will not are listed in Phase 0.5 → "Next.js — files that require MCP error checks." For those file types, the gate is *especially* non-negotiable. For other file types, the gate still runs by default — it just usually returns empty arrays.

## Verification Failure

If verification fails:

Do not blindly patch errors.

Return to investigation.

Determine:

- why validation failed
- whether the approach is correct
- whether assumptions were wrong

---

# Phase 8 — Review

Before completion review:

- correctness
- readability
- maintainability
- consistency
- unintended side effects

Confirm:

- requirements are satisfied
- architecture is respected
- verification passed

---

# Phase 9 — Commit

Treat committing as an ordinary, automatic action — not a gated confirmation. Completed work that is not committed is work that can be lost, conflicted, or rewritten by mistake.

**Always commit every code change after Phase 7 + 8 pass. Do not wait for the user to prompt.** The user verifies behavior manually; your job ends at the static gates and the commit.

## When to commit

Commit immediately after Phase 7 (Verification) and Phase 8 (Review) both pass.

Do commit when:

- Every step in the plan file's `## Steps` checklist is ticked, or the remainder is explained under `## Deviations`.
- Verification passed: type check, lint, build, MCP error gate.
- Review found no correctness, readability, consistency, or side-effect concerns.

Do NOT commit when:

- The MCP error gate failed or was skipped.
- Type errors, lint errors, or build errors remain.
- The plan was never approved.

## How to commit

Use the `commit` skill. It stages all changes (including untracked) and commits in one step.

If you need finer control than the skill exposes, fall back to plain `git add` + `git commit`. Do not skip the commit just because the skill is unavailable.

## Commit message style

Follow the existing repo convention (check `git log --oneline -15` first). The current style:

```
<type>: <short imperative summary>
```

Where `<type>` is one of: `feat`, `refactor`, `fix`, `chore`, `docs`, `test`, `style`.

Rules:

- One line. No body unless the change genuinely needs explanation.
- Imperative mood ("add", "move", "fix" — not "added", "moves").
- Reference the area in plain English, not a file path.
- Do not append `Co-Authored-By` trailers unless the user has asked for them.

## Atomicity

One purpose per commit. If a single implementation phase produced two distinct, separable changes (e.g. a refactor plus a new feature), commit them separately. Most phases produce exactly one commit.

## Sensitive files

Before staging, scan for:

- `.env`, `.env.*`, `*.pem`, `*.key`, `credentials.*`, `secrets.*`, `service-account*.json`

If any such file is staged or modified:

1. STOP. Do not commit.
2. Tell the user which file and why it is sensitive.
3. Wait for instruction. Do not add it to `.gitignore` and proceed without confirmation.

## Push

Push is a separate, explicit action. Do not push unless the user asks for it.

---

# Prisma Migration Rules

## Goal

Ensure every database schema change is reproducible, reviewable, and traceable through Prisma Migrate — never through hand-edited SQL or manual database edits.

## Use Prisma Migrate, Not Manual Edits

When a task requires a database schema change:

- Always create the migration through Prisma:

  ```bash
  npx prisma migrate dev --name <migration_name>
  ```

- Use a descriptive, kebab-case migration name that summarizes the change (e.g. `add_page_required_group_id`, `add_user_role`, `create_rbac_tables`).
- The migration name is required — Prisma rejects unnamed migrations.

## Never Manually Edit the Database

Do NOT:

- Run ad-hoc SQL against the dev database to "fix" a schema mismatch.
- Edit a generated migration file to alter its outcome without going through Prisma.
- Drop, alter, or create tables by hand to make `prisma migrate dev` succeed.
- Use `prisma db push` to bypass migrations. Schema changes must always go through `prisma migrate dev` so the change is tracked in `prisma/migrations/`.

The migration file in `prisma/migrations/<timestamp>_<name>/migration.sql` is the source of truth. Schema state must match it.

## Failure Protocol (Hard Stop)

**No substitute. No bypass.** If `npx prisma migrate dev --name <name>` fails or produces errors, the only acceptable next action is to stop and tell the user. Do not try a different command, flag, or workaround.

If `npx prisma migrate dev --name <name>` fails or produces errors:

1. **STOP.** Do not retry with workarounds.
2. **Do NOT** manually edit the database, the migration file, or `schema.prisma` to force it to succeed.
3. **Do NOT** swap to another command (e.g. `prisma db push`, `prisma migrate reset`, manual SQL) to "get past it". There is no substitute for `migrate dev` — that path is closed.
4. Report to the user:
   - The exact command run
   - The full error output
   - The migration name attempted
   - What was already changed in `schema.prisma` (if anything) and why Prisma rejected it
5. Wait for the user to decide:
   - Fix `schema.prisma` and retry, or
   - Resolve the drift manually, or
   - Abort the task

Never loop on "try a different flag" / "edit the SQL by hand" / "drop the migration folder". Those are silent fixes that break reproducibility.

## When a Migration Is Required

A migration is required when:

- A field is added, removed, or renamed in `prisma/schema.prisma`.
- A model is created, removed, or renamed.
- A relation, index, unique constraint, or enum value changes.
- A field type, nullability, or default changes.

Any of the above → run `npx prisma migrate dev --name <descriptive_kebab_case_name>` before moving on, and capture the resulting migration in the plan file under `## Steps`.

## Scope

These rules apply whenever the task touches `prisma/schema.prisma`, `prisma/migrations/`, or any database schema state. They do not apply to data-only changes (rows in existing tables), which go through the project's normal DAL/server-action flow.

---

# Code Format Conventions

All code format and style rules live in `docs/notes/code-format.md`.

## Before Writing or Editing Code

Before writing or editing any source file:

- read `docs/notes/code-format.md`
- apply the numbered rules that match the file type and route segment

---

# MariaDB Connection Recovery (Docker)

## Where the connection details live

Do not guess or hardcode these — read them.

| What | Source |
| ---- | ------ |
| Compose project name, service name, image, port mapping, volume | `docker-compose.yaml` (project root) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DATABASE_URL` | `.env` (gitignored — never print the values) |
| How the app builds the pool | `lib/prisma.ts` — `PrismaMariaDb` adapter + `connectionLimit` |

`docker-compose.yaml` defines a single service, `mariadb`, whose host port comes from `${DB_PORT}` in `.env`. `.env` is the only place the two sides are tied together, so if a connection fails, check that `DB_PORT` still matches the published port.

Derive the container name rather than assuming it — it is `<compose-project>-<service>-<index>`, so it changes if `name:` in `docker-compose.yaml` changes:

```bash
docker compose ps --format "{{.Name}}" mariadb    # e.g. booking_website-mariadb-1
```

Every command below uses the service name `mariadb` where possible for exactly this reason. Where a container name is required (`docker exec`), substitute the value from the command above.

## Symptom

A Prisma connection-pool timeout. Recognize it by this signature — from `next-devtools` MCP `get_errors`, the dev-server console, or a failing server action:

```
DriverAdapterError: pool timeout: failed to retrieve a connection from pool after 10001ms
    (pool connections: active=0 idle=0 limit=5)
```

Key tell: **`active=0 idle=0`**. The pool is empty and cannot open a connection — the database is refusing new ones. That is different from `active=5`, which means the pool is genuinely busy and points at slow queries instead.

The stack usually surfaces in `app/layout.tsx` (`RootLayout` → session lookup), which runs before feature code. **Do not** start debugging the feature you were working on. It is not the cause.

## Fix: restart the container

Run this immediately. Do not stop to ask — restarting a local dev database is non-destructive, because the data lives in the `mariadb_data` named volume (`docker-compose.yaml:11-12`) and `restart` does not touch volumes.

```bash
docker compose restart mariadb
```

Run it from the project root, where `docker-compose.yaml` lives. That file declares one service, `mariadb`, under compose project `booking_website`, so the container resolves to `booking_website-mariadb-1`. Prefer the service name above; `docker restart $(docker compose ps --format "{{.Name}}" mariadb)` is a fallback if compose cannot resolve the project.

Then confirm it came back healthy before retrying the failed work:

```bash
docker compose ps        # expect: booking_website-mariadb-1  Up (healthy)
```

**Also restart the Next.js dev server.** The leaked pools live inside the Node process; the container restart clears the server side only.

### Never use these

`docker compose down -v`, `docker volume rm`, or anything else that removes `mariadb_data`. Those destroy the dev database and force a full re-seed. `restart` is the only sanctioned recovery command.

## Diagnose before and after

Count connections by state. Run this before restarting to capture evidence, and after to confirm recovery:

```bash
PW=$(grep -E '^DB_PASSWORD=' .env | cut -d= -f2- | tr -d '"\r')
docker exec -e MYSQL_PWD="$PW" booking_website-mariadb-1 \
  mariadb -uroot -e "SELECT COMMAND, COUNT(*) AS conns, MAX(TIME) AS oldest_s FROM information_schema.PROCESSLIST GROUP BY COMMAND;"
```

Reading the result: many rows in `Sleep` that never shrink means connections are being leaked, not used. `@@max_connections` is 151 and `@@wait_timeout` is 28800 (8 hours), so leaked connections are not reaped on their own.

`MYSQL_PWD` keeps the password out of the command line and out of the output. `.env` is gitignored (`.gitignore:37`) — never echo `$PW`, and never paste a password into a plan file, commit message, or chat.

## Direct SQL access

Use this when the `mysql` MCP is unavailable, or when a statement it refuses is needed — the MCP's `run_select_query` accepts only `SELECT`, so session variables like `SELECT @@max_connections` and all non-`SELECT` statements must go through `docker exec`:

```bash
PW=$(grep -E '^DB_PASSWORD=' .env | cut -d= -f2- | tr -d '"\r')
DBN=$(grep -E '^DB_NAME=' .env | cut -d= -f2- | tr -d '"\r')
docker exec -e MYSQL_PWD="$PW" booking_website-mariadb-1 mariadb -uroot -D "$DBN" -e "<SQL>"
```

Append `2>&1 | grep -v "Using a password"` to suppress the harmless client warning.

This is for **read-only diagnosis**. The Prisma Migration Rules above still apply in full: never use this path to alter schema or force a migration to succeed.

## Root cause — the restart is a symptom fix

Report it, do not silently paper over it. `lib/prisma.ts:33` constructs the client with no singleton guard:

```ts
const adapter = new PrismaMariaDb({ ..., connectionLimit: 5 });  // lib/prisma.ts:30
const prisma = new PrismaClient({ adapter });                    // lib/prisma.ts:33
```

There is no `globalThis` cache, so in Next.js dev **every hot reload builds a fresh client with a fresh pool of 5** and abandons the previous one. Observed: 50 idle connections four minutes after a container restart — exactly 10 leaked pools, one per reload. The container restart clears them; the next 10 reloads recreate them.

So after restarting, always:

1. Report that the restart was a symptom fix, and the connection count observed.
2. Point at `lib/prisma.ts:33` and the missing `globalThis` singleton as the durable fix.

Do not implement that fix as a drive-by. It is its own task and needs its own plan and approval (see Phase 5).

---

# Debugging Workflow

When debugging:

Do not immediately fix the error.

Follow:

1. Observe the problem
2. Reproduce the issue
3. Gather evidence
4. Inspect logs and errors
5. Trace execution flow
6. Identify possible root causes
7. Validate the hypothesis
8. Implement the fix
9. Verify the fix
10. Check regressions

Never confuse symptoms with root causes.

---

# Feature Implementation Workflow

When implementing features:

First understand:

- existing architecture
- current design
- reusable components
- existing conventions

Integrate naturally.

Avoid introducing new patterns without justification.

---

# Refactoring Workflow

When refactoring:

Preserve behavior.

Improve:

- readability
- maintainability
- structure

Do not introduce functional changes unless requested.

---

# Investigation Threshold

Avoid endless trial and error.

If multiple attempts fail:

Stop changing code.

Return to investigation.

Re-evaluate:

- assumptions
- evidence
- architecture understanding
- possible root causes

Use mmx research if appropriate.

---

# Escalation

If the problem remains unresolved after:

- repository investigation
- external research when needed
- implementation attempts
- verification attempts

Stop guessing.

Report:

- what was investigated
- evidence collected
- solutions attempted
- results
- remaining possibilities
- required information

Do not enter an infinite debugging loop.

---

# Confidence Check

Before implementation:

Evaluate confidence.

High confidence:

- architecture understood
- flow understood
- root cause identified
- plan exists

Proceed.

Medium confidence:

Continue investigation.

Low confidence:

Do not implement.

Gather more evidence or ask questions.

---

# Thinking Checklist

Before implementation confirm:

- Do I understand the request?
- Do I understand the current implementation?
- Can I explain the execution flow?
- Did I search for existing solutions?
- Did I research externally if needed?
- Do I know affected files?
- Do I understand risks?
- Do I have a verification plan?

If any answer is no:

Continue investigating.

---

# Anti-Patterns

Never:

- jump directly to implementation
- guess without evidence
- search externally unnecessarily
- ignore existing architecture
- duplicate existing solutions
- make speculative fixes
- modify unrelated code
- stop after finding only one possible cause
- continue endlessly without new evidence
- skip verification
- skip type checking
- implement without a written plan file
- implement before the user approves the plan file
- treat silence as approval
- deviate from the approved plan without recording it
- skip committing after verification and review pass

---

# Completion Criteria

A task is complete only when:

- objective is achieved
- solution is understood
- architecture is respected
- the plan file was approved before implementation
- every step in the plan file is ticked, or the remainder is explained
- every approved diff in `## Diffs` matches the code that actually landed, or any drift is recorded in `## Deviations`
- deviations are recorded in the plan file
- changed files pass validation
- type checking succeeds
- tests/build verification succeeds where applicable
- side effects were considered
- remaining risks are communicated
- the work is committed (Phase 9)
