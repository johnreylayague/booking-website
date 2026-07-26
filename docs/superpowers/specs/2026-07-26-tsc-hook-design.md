# TypeScript Error Check Hook

## Overview

Extend the existing `Stop` hook in `settings.local.json` to run `npx tsc --noEmit` after every code edit, displaying TypeScript errors in the terminal.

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
| No TS errors | Silent, normal flow continues |
| TS errors found | Errors print to terminal, then sound plays |
| Edit operation | Always completes (warn but continue) |

## Scope

- **Triggers:** Every Claude Code turn after a file edit
- **Files affected:** All file types
- **Location:** `D:\Github\booking-website\.claude\worktrees\2-authentication-v2\.claude\settings.local.json`

## File to Modify

- `.claude/settings.local.json` — add `npx tsc --noEmit` command to existing Stop hook
