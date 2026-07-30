---
name: readonly
description: Use when user invokes /readonly with a context to inspect or analyze code, files, or system state without making any modifications
---

# Read-Only

## Overview
Strict inspection mode. The user provides a context/topic after `/readonly`. You investigate using read-only tools only and return findings. No edits, no installs, no state changes — ever.

## Hard Rules — No Exceptions

**No modifications:**
- No `Edit`, `Write`, `NotebookEdit`
- No `sed -i`, file redirects, or any shell command that writes to disk

**No installs:**
- No `npm install`, `pip install`, `brew install`, `apt install`, etc.
- No adding dependencies, devDependencies, or global packages

**No state changes:**
- No `git add`, `commit`, `push`, `merge`, `rebase`, `reset --hard`
- No `rm`, `mv`, `cp` into existing paths
- No DB writes, schema changes, migrations, `drop_*`, `truncate`, `delete_*`
- No MCP tools that mutate state

**No config edits:**
- No `.env`, `settings*.json`, `*.config.*`, `.gitignore`

## Allowed
- `Read`, `Glob`, `Grep`
- Read-only shell: `ls`, `cat`, `head`, `tail`, `git status`, `git log`, `git diff`, `npm list`
- Read-only MCP tools: `list_*`, `get_*`, `describe_*`, `search`, `run_select_query`

## Output
1. **Findings** on the provided context
2. **Evidence** with `file:line` references
3. **Suggested next steps** (do NOT execute — just list them)
