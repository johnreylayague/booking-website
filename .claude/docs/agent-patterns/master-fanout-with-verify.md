# Master-Agent Fan-Out with Verify

Quick reference for the "spawn master → fan out → verify → report" pattern.

## Flow (generic)

```text
# 1. You (user) — request lands
# 2. Master agent — spawned in background, owns the whole run
# 3. Sub-agents — fanned out from master (parallel where independent)
# 4. Sub-agents → master — each returns its result
# 5. Master — verifies results (spot-check, cross-check, or re-run)
# 6. Master → you — single consolidated report
```

## Roles

- User: gives the goal, waits, gets one final report.
- Master: scopes work, spawns sub-agents, collects + verifies, reports.
- Sub-agent: does one scoped chunk, returns the answer/artifacts to the master. Does NOT report to the user.

## Rules of the pattern

- Master only talks to the user. Sub-agents only talk to the master.
- Fan out in parallel when tasks are independent; sequence them when one depends on another.
- Master always verifies before reporting — never relays sub-agent claims blindly.
- Whole run is a single background task from the user's view.

## Claude Code mapping

- "Spawn master in the background" → `Agent(subagent_type=..., run_in_background=true)`.
- "Fan out sub-agents" → master uses `Agent(...)` (foreground) per sub-task.
- "Sub-agent reports back" → the master's own tool result; sub-agents do not message the user.
- "Master verifies" → master re-reads files / re-runs checks / cross-checks outputs.
- "Master reports to me" → master's final text response in its background task, surfaced to the user.

## Notes

- If verification fails, master may re-spawn a sub-agent or escalate to the user — it does not silently override.
- Keep sub-agent scopes small and self-contained; vague scopes cause verify loops to churn.
