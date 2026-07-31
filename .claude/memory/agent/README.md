# Engineer Agent — Persistent Memory

This directory holds the **persistent memory** for the `engineer` sub-agent
defined in `.claude/agents/engineer.md`. The JSON files in this folder are
**gitignored** (see `.gitignore` block); only this `README.md` and
`.gitkeep` are tracked.

## Why gitignored

Memory files contain machine-generated state — codebase maps, run history,
learnings — that should not pollute the repo history and that may carry
session-specific timestamps and IDs.

## Files

### `codebase_map.json` — cap 200 entries

Snapshot of files, routes, server actions, schemas, and skills the agent has
discovered. Each entry records what the file is, where it lives, and what it
references.

```jsonc
{
  "version": 1,
  "last_updated": "2026-07-31T12:00:00Z",
  "entries": [
    {
      "id": "<uuid>",
      "path": "app/(main)/profile/page.tsx",
      "kind": "route|module|component|server-action|schema|skill|mcp",
      "summary": "Profile page; server-renders ProfileForm; calls updateProfile.",
      "refs": ["lib/actions/profile-actions.ts", "lib/schemas/profile-schema.ts"],
      "discovered_in_session": "<task-slug>",
      "last_seen_at": "2026-07-31T12:00:00Z",
      "confidence": "verified|inferred"
    }
  ]
}
```

When the array exceeds 200 entries, the oldest entries (by `last_seen_at`)
are pruned on the next write.

### `learnings.json` — cap 50 (append-only)

Reusable patterns and solutions discovered across runs. Append-only; to
supersede an old entry, append a new entry whose `solution` references the
old `id`.

```jsonc
{
  "version": 1,
  "learnings": [
    {
      "id": "<uuid>",
      "phase": "ANALYZE|PLAN|IMPLEMENT|VERIFY",
      "problem": "How to share session between client AuthProvider and server actions.",
      "solution": "Better Auth useSession() in client; headers() to server action auth.api.*.",
      "evidence_paths": ["lib/auth-context.tsx", "lib/actions/auth-actions.ts"],
      "tags": ["auth", "better-auth", "pattern"],
      "created_at": "2026-07-31T12:00:00Z",
      "reusable": true
    }
  ]
}
```

### `session_state.json` — history capped at 20 rows

Tracks the current phase, the current task, and the last 20 runs.

```jsonc
{
  "version": 1,
  "current_phase": "ANALYZE|PLAN|IMPLEMENT|VERIFY|IDLE",
  "current_task": {
    "slug": "<kebab>",
    "title": "<text>",
    "plan_path": "docs/superpowers/plans/...md"
  },
  "history": [
    {
      "started_at": "2026-07-31T12:00:00Z",
      "ended_at": "2026-07-31T12:30:00Z",
      "task_slug": "<kebab>",
      "outcome": "completed|blocked|escalated",
      "phases_completed": ["ANALYZE", "PLAN", "IMPLEMENT", "VERIFY"],
      "notes": "Plan file approved; migrations applied."
    }
  ],
  "last_run_at": "2026-07-31T12:30:00Z",
  "last_outcome": "completed"
}
```

## Caps and rotation

| File | Cap | Behavior on overflow |
|---|---|---|
| `codebase_map.json` | 200 entries | Oldest entries (by `last_seen_at`) pruned on next write. |
| `learnings.json` | 50 entries | Oldest pruned on next write. Append-only semantics preserved within the cap. |
| `session_state.json` | 20 history rows | Oldest history rows pruned on next write. |

## Reset / wipe

To wipe all persistent state and rebuild empty seed files:

```bash
rm .claude/memory/agent/*.json
```

The agent re-seeds empty objects (`{"version":1,"entries":[]}` etc.) on the
next run.

To wipe only one file, delete that specific JSON. The next run re-creates it
with the empty seed shape.

## Concurrent sessions

This memory has **no file locking**. Two parallel sessions writing the same
file will clobber each other. Run the engineer agent **one session at a time**
unless you accept last-write-wins semantics. A lockfile is a future addition.

## Related files

- Agent definition: `.claude/agents/engineer.md`
- Evidence rule (every claim needs file:line): `.claude/skills/codebase-exploration/SKILL.md`
- Phase model (PLAN/IMPLEMENT/VERIFY rules): `.claude/skills/engineering-workflow/SKILL.md`
- mmx delegation contract: `.claude/skills/mmx/SKILL.md`