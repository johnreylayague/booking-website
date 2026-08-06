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

Format: `<number>-<keyword>-<description>`

- **Number** — sequence or issue prefix (e.g. `20`, `30`)
- **Keyword** — short category (auth, booking, ui, payments, …)
- **Description** — slugified action-target (e.g. `add-admin-role`, `fix-date-validation`)

Example: `20-auth-add-user-type-admincustomer-role`

## Workflow

1. **Detect mode** from the argument:
   - Branch name (kebab-case, no spaces) → **Explicit mode**
   - Plain English (sentence) → **Context mode**
2. **Explicit mode** — parse the slug, restate understanding in plain English, then ask for confirmation.
3. **Context mode** — derive a branch name following the convention, then ask for confirmation.
4. After confirmation, run: `powershell -File .claude/scripts/setup-worktree.ps1 -BranchName "<branch-name>"`
5. Report the created worktree path.

## Modes

### Explicit Mode

```
/new-worktree 20-auth-add-admin-role
```

Parse: `20` (number) · `auth` (keyword) · `add-admin-role` (description).

Reply with:
> I read this as: branch `20`, auth category, adding admin role. Confirm?

Wait for `yes` (or a corrected name) before running.

### Context Mode

```
/new-worktree add admin role to auth
```

Derive: `20-auth-add-admin-role`.

Reply with:
> Derived: `20-auth-add-admin-role` (number=20, keyword=auth, description=add-admin-role). Confirm?

Wait for `yes` (or a corrected name) before running.

## Prerequisites

- `.claude/worktrees/` must be gitignored
- Branch name must not collide with an existing worktree folder

## Output

- The new worktree path
- The new branch name
- Next step: `cd '<path>' && npm run dev`
