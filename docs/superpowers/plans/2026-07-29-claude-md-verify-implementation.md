# CLAUDE.md Verification Command Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create `/.claude-md-verify` slash command that verifies CLAUDE.md settings against actual project state, reports issues, and fixes after approval.

**Architecture:** Single command file `.claude/commands/claude-md-verify.md` containing step-by-step instructions for the AI to follow. No code files — purely a documentation-driven command that instructs the AI how to verify and fix CLAUDE.md entries.

**Tech Stack:** None — slash command format (markdown file with frontmatter + structured steps).

---

## File Map

| File | Action |
|------|--------|
| `.claude/commands/claude-md-verify.md` | Create |

No existing files modified. No tests needed — this is a slash command template, not executable code.

---

## Task 1: Create the command file

**Files:**
- Create: `.claude/commands/claude-md-verify.md`

- [ ] **Step 1: Create the command file with frontmatter and command header**

Write the file `.claude/commands/claude-md-verify.md` with this content:

```markdown
---
description: Verify CLAUDE.md settings against actual project state, report issues, and fix after approval
argument-hint: '[optional: specific check names to run, e.g. project-root docs-folder-structure]'
---

## /claude-md-verify

Verifies CLAUDE.md settings against actual project state. Reports issues with exact changes, then fixes after approval.

**Checks available:** `project-root`, `dev-commands`, `docs-folder-structure`, `skills-routing`
**Default:** Runs all checks if no arguments provided.

---

### Pre-flight: Read CLAUDE.md

1. Read the file `CLAUDE.md` in the current working directory
2. Store the full contents for use in checks below
3. If no CLAUDE.md found → output "✗ CLAUDE.md not found in current directory" and stop

---

### Check: project-root

1. In CLAUDE.md, find the line under `## Project Root` that contains a path in backticks followed by "is the project root"
   - Pattern: `` `D:\path\to\project` is the project root. ``
2. Extract the path between the backticks
3. Check if this path exists on disk using `ls` or test command
4. **If path exists:** → report `✓ project-root: OK`
5. **If path does NOT exist:**
   a. Run `git rev-parse --show-toplevel` to auto-detect actual project root
   b. If git returns a path → note this as the corrected path
   c. If git returns nothing → report failure: `✗ project-root: FAILED — path does not exist and cannot be auto-detected`
6. Store result: {check: "project-root", status: "OK"|"needs-fix"|"failed", current: "...", proposed: "..."}

---

### Check: dev-commands

1. In CLAUDE.md, find the `## Dev Commands` section
2. Extract all `npm run X` commands from the code block in that section
3. Read `package.json` from the current directory
4. Parse the `scripts` object from package.json
5. For each extracted npm command:
   - If script key exists in package.json → OK (no report)
   - If script key is missing → note as issue
6. **If all scripts exist:** → report `✓ dev-commands: OK`
7. **If some missing:** → report `✗ dev-commands: N issues found` and list each missing script
8. Store result: {check: "dev-commands", status: "OK"|"needs-fix", missing: [...]}

---

### Check: docs-folder-structure

1. In CLAUDE.md, find the `### Docs Folder Structure` table under `## Docs Conventions`
2. Parse the table: it has columns `Folder` and `Purpose`
3. For each row, extract the folder path from the Folder column
   - Example row: `| \`docs/workflow/\` | Architecture, PRD...` → extract `docs/workflow/`
4. For each folder path:
   - If folder exists on disk → OK (no report)
   - If folder does NOT exist → note as issue (will create)
5. **If all folders exist:** → report `✓ docs-folder-structure: OK`
6. **If some missing:** → report `✗ docs-folder-structure: N issues found` and list each missing folder with `(will create)`
7. Store result: {check: "docs-folder-structure", status: "OK"|"needs-fix", missing: [...]}

---

### Check: skills-routing

1. In CLAUDE.md, find the `### Custom skills` table under `## Skills Routing`
2. Parse the table: it has columns `Skill` and `Trigger`
3. For each row, extract the skill path from the Skill column
   - Example: `| \`helper\` | Open file/folder...` → skill name is "helper", trigger is in Trigger column
   - The skill file path is `.claude/skills/{skill-name}.md` or `.claude/skills/{skill-name}/`
4. For each skill:
   - If `.claude/skills/{name}.md` OR `.claude/skills/{name}/` exists → OK
   - If neither exists → note as issue
5. **If all skills exist:** → report `✓ skills-routing: OK`
6. **If some missing:** → report `✗ skills-routing: N issues found` and list each missing skill
7. Store result: {check: "skills-routing", status: "OK"|"needs-fix", missing: [...]}

---

### Named Check Override (if arguments provided)

If the user provided arguments to the command (e.g., `/.claude-md-verify project-root docs-folder-structure`):
1. Parse the argument list
2. Only run checks that match the provided names
3. Skip all other checks
4. If an unknown check name is provided → report `? Unknown check: "xyz". Available: project-root, dev-commands, docs-folder-structure, skills-routing`

---

### Compile Results

After all checks run (or selected checks if arguments provided):

1. Count checks with status "OK", "needs-fix", and "failed"
2. If any check has status "failed" → output failure message and STOP (do not offer fixes)
3. If all checks are "OK" → output `✓ All checks passed (N/N)` and STOP
4. If any check has status "needs-fix" → compile the list of all issues with their proposed fixes

---

### Report Issues and Request Approval

Output format:
```
✗ {check-name}: {N} issue(s) found
  - {detail} (will {action})
  - {detail} (will {action})
? Fix these {N} issue(s)? [Y/n]
```

Example:
```
✗ docs-folder-structure: 2 issues found
  - docs/notes/: missing (will create)
  - docs/fix/: missing (will create)
? Fix these 2 issues? [Y/n]
```

Wait for user response:
- **Y or empty enter** → proceed to apply fixes
- **n** → output "No changes made." and STOP

---

### Apply Fixes

For each issue stored with status "needs-fix":

**For missing folders (docs-folder-structure):**
- Run `mkdir -p {folder-path}` to create the directory
- Report each created folder

**For missing scripts (dev-commands):**
- Cannot auto-create npm scripts — report "⚠ Cannot auto-create npm scripts. Add them to package.json manually: {list}"

**For missing skill files (skills-routing):**
- Cannot auto-create skill files — report "⚠ Cannot auto-create skill files. Create them manually or remove from CLAUDE.md: {list}"

**For project-root:**
- If path was wrong and git detected a correct path:
  - Read the CLAUDE.md file
  - Replace the old path with the new path in the `## Project Root` section
  - Write the file back
  - Report: `✓ project-root: corrected to "{new-path}"`

---

### Final Report

After applying all fixes:
- Report each fix that was applied
- If no fixes were needed (all were OK) → this step is skipped
- Output: `✓ Verification complete. {N} issue(s) fixed.`
```

- [ ] **Step 2: Verify the file was created correctly**

Run: `ls -la .claude/commands/claude-md-verify.md`
Expected: File exists with content

- [ ] **Step 3: Stage and commit**

```bash
git add .claude/commands/claude-md-verify.md
git commit -m "$(cat <<'EOF'
feat: add claude-md-verify slash command

Verifies CLAUDE.md settings against actual project state:
- project-root path existence
- dev-commands npm scripts in package.json
- docs-folder-structure folders exist
- skills-routing skill files exist

Reports issues and fixes after user approval.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```
