# Advanced Claude Code Tips

## Overview

Quick-reference checklist for advanced Claude Code (CLI) techniques. Each section covers **what** it does, **why** it exists, and **when** to use it. Organized by impact — start at the top.

> **Source**: distilled from [Anthropic's official power-user tips](https://support.claude.com/en/articles/14554000-claude-code-power-user-tips), [ykdojo/claude-code-tips](https://github.com/ykdojo/claude-code-tips), and [50 Claude Code Tips to Ship 10x Faster](https://agentsroom.dev/claude-code-tips). Re-check sources — Claude Code ships frequently and some flags may have changed.

---

## Table of Contents

1. [Parallel Workflows](#1-parallel-workflows)
2. [Planning & Re-Planning](#2-planning--re-planning)
3. [Context Management](#3-context-management)
4. [Memory & Instructions](#4-memory--instructions)
5. [Hooks](#5-hooks)
6. [Permissions & Safety](#6-permissions--safety)
7. [Subagents](#7-subagents)
8. [Verification](#8-verification)
9. [Scheduled & Recurring](#9-scheduled--recurring)
10. [Remote & Mobile](#10-remote--mobile)
11. [MCP & Integrations](#11-mcp--integrations)
12. [Environment Customization](#12-environment-customization)
13. [SDK & Multi-Repo](#13-sdk--multi-repo)
14. [Git/PR Workflow](#14-gitpr-workflow)
15. [Conversation Search](#15-conversation-search)

---

## 1. Parallel Workflows

### What

Run multiple Claude Code sessions in parallel against different branches or worktrees.

### Why

When a task is independent (e.g., backfill 30 migrations, fan a refactor across 50 files), running one session at a time wastes wall-clock time. Worktrees give each session a clean filesystem; tmux keeps each visible.

### How

```bash
# Open a session in an isolated worktree with its own tmux pane
claude --worktree --tmux

# Spawn many worktree agents, each opens its own PR
/batch
```

In agent frontmatter, isolation can be enforced per-subagent:

```yaml
# .claude/agents/worktree-worker.md
model: haiku
isolation: worktree
```

`Ctrl+B` backgrounds a long-running bash command while you keep working in the main session.

### When to use

- Migration sweep across many files.
- Independent PRs (e.g., one feature per page).
- Long-running watch commands (`npm run dev`, `docker logs`).

---

## 2. Planning & Re-Planning

### What

Use **plan mode** (Shift+Tab) to investigate before writing code, and re-enter it when execution drifts.

### Why

Mid-stream course-correction leaves stale context behind. A clean re-plan lets Claude drop noise and start from the goal. Two Claudes reviewing the same plan catches more than one.

### How

```bash
# Cycle: default → acceptEdits → plan → auto
Shift+Tab

# Set reasoning depth for hard tasks
/effort xhigh   # or max for debug/architecture
```

Patterns:

- **Plan review** — One Claude drafts, a second Claude reviews as a staff engineer.
- **Re-plan, don't steer** — When something goes wrong, return to plan mode rather than streaming corrections.
- **Auto session naming** — Claude names sessions after planning; override with `claude --name "auth-refactor"`.

### When to use

- Any non-trivial feature touching >3 files.
- Refactors where the *shape* matters more than the diff.
- Architecture decisions that affect multiple subsystems.

---

## 3. Context Management

### What

Keep context small. Split sessions by topic. Use forking, half-clone, and proactive compaction.

### Why

Performance degrades as context grows. A stale, polluted context is worse than no context.

### How

```bash
# Fresh context per topic — split work into separate sessions
claude --resume <id> --fork-session   # or alias --fs

# Half-clone / quarter-clone — keep only the recent half
/branch
```

For proactive compaction:

```json
// .claude/settings.json — disable auto-compact, write HANDOFF.md, start fresh
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [{ "type": "command", "command": "check-context.sh" }]
      }
    ]
  }
}
```

**`/btw`** — one-turn side question with full context but no tool calls.

### When to use

- Long sessions approaching 50% context.
- When switching topics mid-session.
- Before running expensive operations (bulk refactor, large migration).

---

## 4. Memory & Instructions

### What

Four layers of persistence, in order of load cost:

| Layer | Loaded | Use for |
|---|---|---|
| `CLAUDE.md` | Always | Stable project rules |
| Skills | On-demand | Repeatable workflows |
| Slash Commands | User-invoked | Manual triggers |
| Auto memory | Per-session | Learned preferences |

### Why

`CLAUDE.md` is *always* loaded — keep it minimal. Skills load only when relevant. The auto-memory system saves preferences/corrections between sessions.

### How

```bash
# /memory — manage auto memory
/memory

# Self-correcting loop (after every correction)
# "Update your CLAUDE.md so you don't make that mistake again."

# Notes directory pattern (one file per task, updated after every PR)
# Pointed to from CLAUDE.md
```

```yaml
# @claude in PRs — GitHub Action adds review learnings to CLAUDE.md
# install via /install-github-app
```

### When to use

- **CLAUDE.md** — Only for rules that apply to *every* session in this repo.
- **Skills** — Anything done more than once a day.
- **Auto memory** — Personal preferences, correction patterns.

---

## 5. Hooks

### What

Deterministic scripts fired by Claude Code events. Lives in `~/.claude/settings.json` or `.claude/settings.json`.

### Why

Hooks are the **only** way to enforce behavior outside the model's control. The model can refuse to follow a CLAUDE.md rule; a hook cannot be ignored.

### Available hooks

| Hook | Fires when | Use case |
|---|---|---|
| `SessionStart` | Session begins | Dynamically load context |
| `PreToolUse` | Before a tool runs | Log every bash command |
| `PostToolUse` | After a tool runs | Auto-format code |
| `PermissionRequest` | Approval needed | Route to Slack/Opus for review |
| `Stop` | Session ends | Run deterministic checks |
| `PostCompact` | After context compression | Re-inject critical instructions |

### How

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "bun run format || true" }
        ]
      }
    ]
  }
}
```

### When to use

- Auto-formatting on every edit.
- Logging shell commands for audit.
- Routing dangerous operations (e.g., `rm -rf`) to a human review.
- Re-injecting project context after `/compact`.

---

## 6. Permissions & Safety

### What

Three layers: permission allow-lists, sandbox runtime, and the auto-mode classifier.

### Why

Pre-approving safe commands removes friction. The sandbox isolates destructive operations. Auto-mode adds judgment without the prompt.

### How

```bash
# Configure wildcard allow-lists
/permissions
# e.g. allow: Bash(bun run *), Edit(/docs/**)

# Cycle modes: default → acceptEdits → plan → auto
Shift+Tab

# Opt into sandbox runtime
/sandbox
# Three modes: sandbox+auto-allow, sandbox+regular, none
```

```bash
# Skip all prompts — ONLY inside containers
claude --dangerously-skip-permissions
# Pair with safeclaw preset for container isolation
```

### When to use

- **Allow-list** — Any command you've run safely >10 times.
- **Sandbox** — Bulk automation, agent work.
- **Auto-mode** — Day-to-day interactive use once trust is established.
- **Skip-permissions** — Container-only, never on host.

---

## 7. Subagents

### What

Subagents are independent Claude instances with their own context, tools, and (optionally) model. They return a final result to the parent.

### Why

Spawning subagents offloads work from the parent's context. The parent stays clean; the subagent burns context on a focused task.

### How

```yaml
# .claude/agents/reviewer.md
---
name: reviewer
color: orange
tools: Read, Grep, Glob
disallowedTools: Write, Edit
model: sonnet
permission_mode: default
---
You are a code reviewer. Read-only.
```

```bash
# Launch with a specific agent
claude --agent reviewer

# Runtime request — "use subagents" prompt suffix
# Offloads without polluting main context

# Subagent model selection — ask for Opus/Haiku by complexity
```

### When to use

- Code review (read-only agent).
- Bulk file analysis (parallel Haiku agents).
- Long-running research tasks.
- Verification (independent second-opinion agent).

---

## 8. Verification

### What

The #1 tip: verify every claim, especially Claude's own.

### Why

Claude models hallucinate file paths, line numbers, and behaviors. Without verification, you ship bugs.

### How

```bash
# Append to a task — runs parallel review for reuse, quality, efficiency
/simplify

# In conversation:
# "Prove to me this works" — Claude diffs main vs feature branch
# "Grill me on these changes" — forces validation before PR
```

Verification tools:

- **Chrome extension** — Claude iterates on frontend by viewing output in a real browser.
- **Desktop app browser** — Built-in browser auto-starts and tests web servers.
- **Playwright MCP** — Accessibility-tree based browser tests (preferred over `/chrome` for a11y).
- **Double-check table** — End responses with a verification table you actually fill in.

### When to use

- **Every** implementation, but especially:
  - Migrations.
  - Auth/permission code.
  - API contracts.
  - Anything touching CLI flags (`--bare`, `--worktree`, etc.).

---

## 9. Scheduled & Recurring

### What

Run tasks on a schedule: locally (`/loop`) or in the cloud (`/schedule`).

### Why

Some work is best left to a runner — daily PR summaries, hourly deploy checks, weekly dependency audits. Doing it manually wastes attention.

### How

```bash
# Local — runs while Claude Code is open, up to 3 days
/loop 5m /babysit
/loop 30m /slack-feedback
/loop 1h /pr-pruner

# Cloud — keeps running when laptop is closed
/schedule
# e.g. daily PR-summary job that posts to Slack
```

**Combo pattern** — turn a common workflow into a skill, drive it with a loop.

### When to use

- Polling CI/deploy status.
- Periodic code maintenance (dependency bumps, branch cleanup).
- Background monitoring while you focus on other work.

---

## 10. Remote & Mobile

### What

Drive Claude from your phone, or move a session between devices.

### Why

Long-running tasks don't need to wait for you to be at the keyboard. Some workflows (reviewing PRs on the go) are mobile-first.

### How

```bash
# Continue a cloud session on your machine
claude --teleport      # or /teleport

# Control a local session from phone/web
/remote-control        # or /rc

# Spawn a new local session from mobile (CLI v2.1.51+)
claude remote-control

# Persistent — enable in /config
# "Enable Remote Control for all sessions"
```

Plugins:

```bash
# iMessage plugin — official
/plugin install imessage@claude-plugins-official
```

### When to use

- Long-running tasks that need nudging from your phone.
- Reviewing PRs away from your desk.
- Setting up a "always-on" developer environment.

---

## 11. MCP & Integrations

### What

Model Context Protocol: external tools (databases, APIs, browsers) Claude can call directly.

### Why

Without MCP, you copy-paste data in and out. With MCP, Claude reads the database, queries Slack, and pushes commits.

### How

```bash
# Add an MCP server
claude mcp add <name> --command <cmd>
# Or define in settings.json
```

```json
{
  "mcpServers": {
    "bigquery": {
      "command": "bq",
      "args": ["mcp"]
    }
  }
}
```

**Pattern** — `bq` CLI skill checked into the codebase; team reports not writing SQL by hand for 6+ months.

### When to use

- **Bug fixing via Slack MCP** — paste a thread, say "fix this."
- **Database queries** — BigQuery, Postgres, MySQL.
- **Log analysis** — point at docker logs / CloudWatch.
- **Browser automation** — Playwright MCP for accessibility-tree workflows.

---

## 12. Environment Customization

### What

Customize Claude Code's UI, voice, spinners, status line, and keybindings.

### Why

The default UI is functional but generic. Tailoring it to your muscle memory and visual preference compounds over thousands of sessions.

### How

```bash
/config          # light/dark, output style (Explanatory, Learning, custom)
/terminal-setup  # Shift+Enter for newlines (Warp, Alacritty, Ghostty recommended)
/statusline      # generate custom status line from .bashrc/.zshrc
/color           # per-session prompt color (distinguish 3-5 parallel sessions)
/keybindings     # remap keys; live-reload
/voice           # voice input (hold space)
```

```json
// settings.json — set env vars declaratively
{
  "env": {
    "DEBUG": "true",
    "LOG_LEVEL": "info"
  }
}
```

### When to use

- **Color per session** — when running 3+ parallel sessions.
- **Custom status line** — model, dir, context %, cost.
- **Voice input** — when away from keyboard or in flow state.
- **Env vars** — instead of wrapper scripts.

---

## 13. SDK & Multi-Repo

### What

Use Claude Code as a library in scripts, or access multiple repos in one session.

### Why

Programs call Claude. Workflows span repos. The SDK and `--add-dir` flag unlock both.

### How

```bash
# Print mode — one-shot, no UI
claude -p "summarize this file"

# Bare mode — skip local config for ~10x faster startup
claude -p --bare
# Default in a future version; opt OUT of project context, not into it
```

```bash
# Grant access to additional folders across repos
claude --add-dir /path/to/other-repo
# or in settings.json:
# "additionalDirectories": ["/path/to/other-repo"]

# Branch off an existing session
claude --resume <id> --fork-session
```

### When to use

- **CI pipelines** — bulk operations, predictable startup.
- **Cross-repo refactors** — one PR touching multiple repos.
- **Latency-sensitive integrations** — every 50ms matters.

---

## 14. Git/PR Workflow

### What

Let Claude handle commits, branches, and PRs — with safety checks.

### Why

Manual git is repetitive. Claude already knows the conventions; let it apply them.

### How

```bash
# In conversation
# "commit this with a focused message"
# "open a draft PR against main"
# "investigate this Actions failure"  → /gha <url>
```

```json
// settings.json — disable attribution (replaces deprecated includeCoAuthoredBy)
{
  "attribution": { "coAuthoredBy": false }
}
```

Patterns:

- **Draft PRs for safety** — never push directly to main.
- **Interactive PR review** — go file-by-file at your pace.
- **`/gha <url>`** — slash command that investigates CI failures, checks flakiness, identifies breaking commits.

### When to use

- **Every commit** — let Claude draft the message.
- **Every PR** — let Claude draft the description.
- **Every CI failure** — let Claude investigate before you do.

---

## 15. Conversation Search

### What

Full session transcripts are stored on disk. You can grep them.

### Why

You'll ask "didn't I solve this last month?" three times before you remember to check. Make it one step.

### How

```bash
# Stored in ~/.claude/projects/<project>/*.jsonl
# Slashes in commands become dashes
# e.g. /clear → _clear.jsonl

# Find today's sessions matching a pattern
find ~/.claude/projects -mtime 0 -exec grep -l -i "auth refactor" {} \;

# Or just ask Claude
# "Search this week's sessions for anything related to booking modal"
```

### When to use

- Recurring problems ("didn't I fix this already?").
- Reusing solutions from past sessions.
- Building institutional knowledge across sessions.

---

## Sources

- [Anthropic — Claude Code Power User Tips](https://support.claude.com/en/articles/14554000-claude-code-power-user-tips)
- [ykdojo — 40+ Claude Code Tips](https://github.com/ykdojo/claude-code-tips)
- [AgentsRoom — 50 Claude Code Tips to Ship 10x Faster](https://agentsroom.dev/claude-code-tips)
- [Claude Code Docs](https://code.claude.com/docs/en/memory)

> **Verify before relying on a flag** — Claude Code ships frequently. Check `code.claude.com/docs` and the current `--help` output before committing to a workflow.
