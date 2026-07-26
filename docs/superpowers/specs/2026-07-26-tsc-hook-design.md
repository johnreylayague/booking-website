# TypeScript + ESLint Error Check Hook

## Overview

Extend the existing `Stop` hook in `settings.local.json` to run `npx tsc --noEmit` and `npm run lint` after every code edit, displaying TypeScript and ESLint errors in the terminal.

## Hook Configuration

```json
"hooks": {
  "Stop": [
    {
      "matcher": "",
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
    }
  ]
}
```

## Behavior

| Scenario | Result |
|----------|--------|
| No errors | Silent, normal flow continues |
| TypeScript errors found | TS errors print to terminal |
| ESLint errors found | ESLint errors print to terminal |
| Any errors | Sound plays after errors |
| Edit operation | Always completes (warn but continue) |

## Scope

- **Triggers:** Every Claude Code turn after a file edit
- **Files affected:** All file types
- **Location:** `D:\Github\booking-website\.claude\worktrees\2-authentication-v2\.claude\settings.local.json`

## File to Modify

- `.claude/settings.local.json` — add `npx tsc --noEmit` and `npm run lint` commands to existing Stop hook

## Checks Included

| Check | Command | Catches |
|-------|---------|---------|
| TypeScript | `npx tsc --noEmit` | Type errors |
| ESLint | `npm run lint` | Code style, unused vars, suspicious patterns |
