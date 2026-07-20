---
name: viewing-file-changes
description: Use when user asks to show, view, or open file changes, diffs, worktree changes, or modifications in VS Code from the CLI on Windows
---

# Viewing File Changes

## Overview

How to view file changes and diffs in VS Code from the CLI on Windows. Covers the fastest paths and the common pitfalls of the Source Control panel.

## When to Use

- User asks to "show me the changes" or "open the diff"
- User wants to see git worktree changes
- User wants to view a file's modifications
- User is in CLI and wants to trigger VS Code's diff view

## Core Pattern

**For a single file's changes vs HEAD:** `code -d <file>` opens VS Code's diff view. This is the fastest path and needs no temp file.

**For untracked files (no HEAD version):** `code <file>` opens the file directly.

**For project-wide changes:** `code .` opens the project, then press `Ctrl+Shift+G` inside VS Code to open the Source Control panel.

**For CLI-only diff:** `git diff <file>` shows the diff in the terminal.

## Quick Reference

| Goal | Command |
|------|---------|
| Open VS Code diff view of file vs HEAD | `code -d <file>` |
| Open file in VS Code | `code <file>` |
| Open project in VS Code | `code .` |
| Force reuse of existing VS Code window | `code -r -d <file>` |
| Show git diff in CLI | `git diff <file>` |
| List untracked files | `git status` |

## Common Mistakes

- **Trying to open Source Control panel from CLI**: VS Code's `code` command has NO flag for this. You must press `Ctrl+Shift+G` inside VS Code.
- **Creating temp files unnecessarily**: `code -d <file>` reads HEAD from git directly. No temp file needed.
- **Using Unix paths in Git Bash on Windows**: VS Code is a Windows app. Use Windows-style paths (`D:/...`) or relative paths.
- **Assuming `git difftool` uses VS Code**: It uses whatever is configured (often WinMerge). Configure it first: `git config --global diff.tool vscode`
- **Reusing the same window**: Use `code -r` to force the file to open in the existing VS Code window.

## Key Insight

The Source Control / worktree-changes panel in VS Code is a UI element that can only be triggered from inside the VS Code window. The `code` CLI can open files and diffs, but cannot open panels.
