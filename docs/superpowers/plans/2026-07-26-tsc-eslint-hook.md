# TypeScript + ESLint Error Check Hook Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the Stop hook in `settings.local.json` to run `npx tsc --noEmit` and `npm run lint` after every code edit.

**Architecture:** Single-file modification adding two command hooks to the existing Stop hook chain.

**Tech Stack:** Claude Code hooks, TypeScript, ESLint

---

### Task 1: Update settings.local.json with TypeScript and ESLint hooks

**Files:**
- Modify: `.claude/settings.local.json`

- [ ] **Step 1: Read current settings.local.json**

```json
{
  "enabledPlugins": {
    "superpowers@claude-plugins-official": true
  },
  "permissions": {
    "allow": ["Read", "Write(**)", "Edit(**)", "Bash(**)"],
    "bypass": ["Edit(**)", "Write(**)"]
  },
  "hooks": {
    "Stop": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "[System.Media.SystemSounds]::Asterisk.Play()"
          }
        ]
      }
    ]
  }
}
```

- [ ] **Step 2: Add TypeScript and ESLint commands to Stop hook**

Replace the hooks array with:
```json
"hooks": [
  {
    "type": "command",
    "command": "npx tsc --noEmit"
  },
  {
    "type": "command",
    "command": "npm run lint"
  },
  {
    "type": "command",
    "command": "[System.Media.SystemSounds]::Asterisk.Play()"
  }
]
```

- [ ] **Step 3: Verify the file**

Read the file to confirm it looks correct.

- [ ] **Step 4: Commit**

```bash
git add .claude/settings.local.json
git commit -m "feat: add tsc and lint to Stop hook for post-edit checks

- npx tsc --noEmit catches TypeScript errors
- npm run lint catches ESLint errors
- Sound plays after checks complete"

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
```

---

### Task 2: Verify the hook works

**Files:**
- Test: `.claude/settings.local.json`

- [ ] **Step 1: Make a trivial edit to trigger the hook**

Edit any file (e.g., add a comment in a .ts file).

- [ ] **Step 2: Observe hook output**

After the edit, confirm:
- `npx tsc --noEmit` runs and outputs any TypeScript errors (or silent if none)
- `npm run lint` runs and outputs any ESLint errors (or silent if none)
- Sound plays after

- [ ] **Step 3: Revert the test edit**

```bash
git checkout -- <test-file>
git commit -m "chore: revert test edit"
```
