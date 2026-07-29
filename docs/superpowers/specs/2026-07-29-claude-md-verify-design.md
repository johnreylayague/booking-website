# CLAUDE.md Verification Command Design

## Overview

A slash command `/.claude-md-verify` that reads CLAUDE.md, runs built-in checks against actual project state, reports issues with exact fixes, and applies changes only after user approval.

## Core Behavior

- Checks run automatically on invocation
- Any fixable issue is reported with the exact change to be made
- User approves before any change is made
- If any check fails and cannot be auto-fixed, entire run fails — no partial changes

## Built-in Checks

| Check | Verifies |
|-------|----------|
| `project-root` | Path in `## Project Root` exists on disk |
| `dev-commands` | Each `npm run` script in `## Dev Commands` exists in `package.json` |
| `docs-folder-structure` | Each folder in `### Docs Folder Structure` table exists |
| `skills-routing` | Each skill file in `### Custom skills` table exists |

### Check Logic

**project-root**
1. Extract path from line matching `` `D:\Github\booking-website\...` is the project root. ``
2. Verify path exists on disk
3. If missing → attempt auto-detect via `git rev-parse --show-toplevel`
4. If cannot detect → fail with message

**dev-commands**
1. Extract each `npm run X` command from `## Dev Commands` section
2. Read `package.json` and verify each `scripts` key exists
3. Report missing scripts only

**docs-folder-structure**
1. Parse `### Docs Folder Structure` table (folder | purpose columns)
2. For each folder path, check if directory exists
3. Report missing folders (will create)

**skills-routing**
1. Parse `### Custom skills` table (skill | trigger columns)
2. For each `.claude/skills/*` path, verify file exists
3. Report missing skill files

## Output Format (Compact)

Success:
```
✓ All checks passed (4/4)
```

Issues found:
```
✓ project-root: OK
✓ dev-commands: OK
✗ docs-folder-structure: 2 issues found
  - docs/notes/: missing (will create)
  - docs/fix/: missing (will create)
? Fix these 2 issues? [Y/n]
```

Unfixable:
```
✗ project-root: FAILED — path "D:\old" does not exist and cannot be auto-detected
  (Run from correct project directory or update CLAUDE.md manually)
```

## Interaction Flow

1. Invoke `/.claude-md-verify [optional: check names]`
2. Run checks silently
3. Report all issues with exact changes to be made
4. Prompt: `? Fix these N issues? [Y/n]`
   - Y → apply fixes, report final result
   - n → exit cleanly
   - Default (empty enter) → Y (auto-confirm)
5. Unfixable issue → full run fails, no partial fixes

## File Structure

**Command file:** `.claude/commands/claude-md-verify.md`

Self-contained step-by-step guide. No additional files.

## Named Check Override

Optional arguments run only specified checks:
```
/.claude-md-verify project-root docs-folder-structure
```

If no arguments provided, all checks run.
