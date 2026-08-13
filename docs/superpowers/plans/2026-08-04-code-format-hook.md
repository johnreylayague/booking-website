# Code-Format Compliance Hook

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After any `Write`, `Edit`, or `MultiEdit` tool completes, the AI automatically checks the changed file against `docs/notes/code-format.md` rules and fixes any violations — no manual review needed.

**Architecture:** A `PostToolUse` hook on `Write|Edit|MultiEdit` spawns a fast `haiku`-model agent that reads the rules file, reads the changed file, and fixes violations via Edit. Single task: add one `agent` hook to `.claude/settings.json`.

**Scope:** Only files changed during the current task are checked. The hook never scans or reports on unchanged files.

**Tech Stack:** `docs/notes/code-format.md` (rules 1–9), `settings.json` hook, `haiku` model for the check agent.

---

## Global Constraints

- **Never alter existing code.** The hook only reads and reports. It does not fix, edit, or delete anything.
- **Only report on changed files.** The hook receives the file path from the tool result — it does not scan the whole codebase.
- **Hook fires after every Write/Edit/MultiEdit** — not just at task boundaries.
- The `PostToolUse` hook is named `post-tool-codeformat` to match the naming convention of `post-tool-typecheck` and `post-tool-lint`.

---

## Task 1: Register a PostToolUse hook in settings.json

**Files:**
- Modify: `.claude/settings.json`

**Implementation:** Add a `PostToolUse` hook on `Write|Edit|MultiEdit` that injects a reminder into the model context after every file change. The hook uses the `agent` type to run a lightweight prompt that tells the AI: "Check the changed file against docs/notes/code-format.md rules."

This is simpler than a PowerShell script — the AI does the actual checking. The hook just wakes the AI up with the right context after each edit.

Merge the following into `hooks.PostToolUse` in `.claude/settings.json`:

```json
{
  "matcher": "Write|Edit|MultiEdit",
  "hooks": [
    {
      "type": "agent",
      "prompt": "A file was just changed. Read docs/notes/code-format.md to get the current rules (rules 1–9), then read the changed file and check it against all applicable rules. If any rule is violated, fix it by editing the file. If no violations, do nothing. Changed file: $ARGUMENTS",
      "model": "haiku",
      "timeout": 30
    }
  ]
}
```

- `$ARGUMENTS` is the PostToolUse JSON (contains `tool_input.file_path`).
- `model: haiku` — fast, cheap model for a simple check.
- `timeout: 30` — 30 seconds max.
- The agent reads the file and the rules, then fixes violations directly via Edit.

**After merging**, the `PostToolUse` section should look like:

```json
"PostToolUse": [
  {
    "matcher": "Write|Edit|MultiEdit",
    "hooks": [
      {
        "type": "command",
        "command": "powershell.exe -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/post-tool-typecheck.ps1"
      },
      {
        "type": "command",
        "command": "powershell.exe -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/post-tool-lint.ps1"
      },
      {
        "type": "agent",
        "prompt": "A file was just changed. Read docs/notes/code-format.md to get the current rules (rules 1–9), then read the changed file and check it against all applicable rules. If any rule is violated, fix it by editing the file. If no violations, do nothing. Changed file: $ARGUMENTS",
        "model": "haiku",
        "timeout": 30
      }
    ]
  }
],
```

**Commit:**
```bash
git add .claude/settings.json
git commit -m "feat: add code-format PostToolUse agent hook"
```

---

## Manual Testing Commands

```bash
# 1. Verify settings.json is valid JSON
jq '.' .claude/settings.json > $null && echo "settings.json: valid JSON"

# 2. Trigger a real Write/Edit and watch for auto-fix edits in the transcript
```

## Self-Review Checklist

- [ ] `.claude/settings.json` updated — `PostToolUse` `agent` hook added without removing existing hooks.
- [ ] Hook fires after every Write/Edit/MultiEdit.
- [ ] Hook uses `haiku` model and `timeout: 30`.
- [ ] `$ARGUMENTS` is passed so the agent knows which file changed.
- [ ] Commit message uses `feat:` prefix.
