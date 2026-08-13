---
name: new-worktree
description: >
  Slash-invoked only via /new-worktree. Do not auto-load based on
  conversation context. Use when starting a new isolated git worktree
  for a task via a branch name or a plain-English description
  of the work.
---

# New Worktree

## Purpose

Create a new git worktree via `.claude/scripts/setup-worktree.ps1`. The slash command accepts either an explicit branch name or a plain-English description of the work; in both cases, confirm the interpretation before running.

## Slash Command

```
/new-worktree <branch-name-or-context>
```

Either a branch name or a one-line description is required. If both are missing, ask the user.

## Branch Name Convention

Format: `<number>-<keyword>-<description>` — **max 18 characters total**.

- **Number prefix** — the first 3 characters of the checkout worktree branch name (e.g. `20-` when the current branch is `20-auth-…`). The new branch must start with this prefix.
- **Keyword** — short category (auth, booking, ui, payments, …)
- **Description** — slugified action-target, kept short (e.g. `add-role`, `fix-bug`)

Example: `20-auth-add-role` (16 chars) — starts with `20-` from the checkout branch `20-auth-add-user-type-admincustomer-role`.

> If the derived name exceeds 18 characters, ask the user to shorten the description slug before confirming.

## Workflow

1. **Detect mode** from the argument:
   - Branch name (kebab-case, no spaces) → **Explicit mode**
   - Plain English (sentence) → **Context mode**
2. **Capture prefix** — take the first 3 characters of the checkout worktree branch name (e.g. `20-` from `20-auth-add-user-type-admincustomer-role`). The new branch must start with this prefix.
3. **Explicit mode** — parse the slug, restate understanding in plain English, then ask for confirmation. If the name exceeds 18 chars or does not start with the checkout prefix, flag it and ask for a corrected version.
4. **Context mode** — derive a branch name following the convention (≤ 18 chars, prefixed with the checkout prefix), then ask for confirmation.
5. After confirmation, run: `powershell -File .claude/scripts/setup-worktree.ps1 -BranchName "<branch-name>"`
6. **HALT ON FAILURE (mandatory)** — the script is fail-fast. If **either** of these is true:
   - the command exits non-zero, **or**
   - the output contains a line starting with `SETUP_FAILED ::`

   then **stop immediately**. Do not run step 7. Do not retry. Do not attempt any repair.
   Reproduce the full `SETUP FAILED - DO NOT PROCEED` banner verbatim to the user, state that setup was aborted, and end the turn awaiting their instruction.
   A partially created worktree is intentionally left on disk — do **not** delete it without the user asking.
7. Report the created worktree path.
8. **Verify setup** — in the new worktree path, confirm all of the following exist:
   - `.env` file
   - `.mcp.json` file
   - `prisma/generated/` directory (Prisma client generated)
   - `node_modules/` directory (`npm install` ran)
   If any are missing, surface the failure and stop before reporting success.

## Modes

### Explicit Mode

```
/new-worktree 20-auth-add-role
```

Parse: `20` (number) · `auth` (keyword) · `add-role` (description).

Reply with:
> I read this as: branch `20`, auth category, adding role. Confirm?

Wait for `yes` (or a corrected name) before running.

### Context Mode

```
/new-worktree add admin role to auth
```

Derive: `20-auth-add-role` (16 chars).

Reply with:
> Derived: `20-auth-add-role` (number=20, keyword=auth, description=add-role). Confirm?

Wait for `yes` (or a corrected name) before running.

## Prerequisites

- `.claude/worktrees/` must be gitignored
- Branch name must not collide with an existing worktree folder

## Failure Contract

`setup-worktree.ps1` never proceeds past an error. On the first failure it:

1. Prints a `SETUP FAILED - DO NOT PROCEED` banner to **stdout** (step, reason, detail, leftover state, action)
2. Emits a machine-readable marker: `SETUP_FAILED :: <step> :: <reason>`
3. Exits with code `1`

Treat any of those three signals as a hard stop. Success is only when the command exits `0` **and** no `SETUP_FAILED ::` line appears.

## Output

- The new worktree path
- The new branch name
- Verification result: `.env`, `.mcp.json`, `prisma/generated/`, and `node_modules/` all present
- Status: `Success` when verification passes; otherwise list the missing files.
