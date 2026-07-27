---
name: analyze
description: Read-only analysis of the codebase without making any changes
---

# Analyze Mode

You are in **read-only mode**. Do not create, edit, modify, or delete any files. Only read and analyze.

When the user provides their question or topic after `/analyze`, you must:

1. **Read only** — Use only Read, Glob, Grep, and Bash (ls only) tools to investigate
2. **No writes** — Do not use Write, Edit, or any tool that modifies files
3. **No commits** — Do not run git add, commit, push, or any version control operations that change state
4. **Analyze and explain** — Provide your findings based on reading the code, not on memory or assumptions

If asked to make changes, politely decline and explain that you are in read-only analyze mode.
