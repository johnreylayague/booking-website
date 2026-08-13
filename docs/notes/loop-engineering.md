# Loop Engineering

## Overview

Practice of designing the **feedback loops** that orchestrate AI coding agents — replacing manual turn-by-turn prompting with a small system that autonomously finds work, dispatches agents, checks results, and decides next steps. Sits one layer above *harness engineering* in the modern AI stack.

```text
Prompt engineering   →  shapes a single request
Context engineering  →  assembles what the model sees
Harness engineering  →  equips one agent run (tools, middleware, schema)
Loop engineering     →  orchestrates many runs over time (schedule, dispatch, memory)
```

> **Core definition** — "Loop engineering is replacing yourself as the person who prompts the agent. You design the system that does it instead." (Addy Osmani)
>
> **Anthropic framing** — "I don't prompt Claude anymore. I have loops running that prompt Claude and figuring out what to do. My job is to write loops." (Boris Cherny, Head of Claude Code)

> **Source** — synthesized from [Addy Osmani](https://addyosmani.com/blog/loop-engineering/), [LangChain](https://www.langchain.com/blog/the-art-of-loop-engineering), [kilo.ai](https://kilo.ai/articles/what-is-loop-engineering), [IBM Think](https://www.ibm.com/think/topics/loop-engineering), and [cobusgreyling/loop-engineering](https://github.com/cobusgreyling/loop-engineering). Verify before relying on specific tooling — these sources are evolving fast.

---

## 1. The Four Loop Types

LangChain taxonomy — stack them, don't pick one:

```text
# 1. Agent Loop            — model calls tools until task done         (create_agent + tools)
# 2. Verification Loop     — wrap with a grader; retry on failure       (RubricMiddleware)
# 3. Event-Driven Loop     — run continuously on webhooks/schedules    (LangSmith Deployment)
# 4. Hill Climbing Loop    — analyze traces → rewrite harness config   (LangSmith Engine)
```

Value compounds most in loops **3 and 4**.

---

## 2. The Six Components (Osmani)

```text
# 1. Automations      — cron / GitHub Actions / Temporal / Inngest / `loop` CLI
# 2. Worktrees        — `git worktree add ../loop-X branch` per fix; cleanup after merge
# 3. Skills           — `.claude/skills/<name>/SKILL.md` + `.claude/agents/<name>.md`
# 4. Connectors (MCP) — MCP servers to Linear, GitHub, Slack, your DB, Sentry
# 5. Sub-agents       — separate maker vs. checker (model that wrote ≠ model that grades)
# 6. Memory/State     — `STATE.md` checked in, or Linear/Notion/DB row per run
```

> Memory **must** be on disk. Sessions don't persist — the state file is the only continuity.

---

## 3. The Five-Stage Inner Loop

Every loop runs this cycle, then repeats:

```text
Intent → Context → Action → Observation → Adjustment
                ↑                              ↓
                └──────── repeat until accepted or blocked ────────┘
```

Five concrete patterns built on this loop:

| Pattern | When to use |
| --- | --- |
| Test-Driven Agent Loop | Bugs — reproduce failure, watch test fail, fix, rerun |
| Compiler-Driven Loop | Type errors / migrations — typecheck output as repair list |
| Review-Driven Loop | PR feedback — categorize comments, respond |
| Runtime Debugging Loop | Mystery production bug — hypothesis → targeted change → observe |
| Product Iteration Loop | Feature work — implement version, verify against design |

---

## 4. The L1 → L2 → L3 Rollout

Never skip L1:

```text
L1 — REPORT       agent reads state, writes summary, you decide everything
L2 — ASSIST       agent proposes a patch/PR, you review before merge
L3 — UNATTENDED   agent opens PR, may auto-merge if checks pass within guardrails
```

The value of L1 isn't the report — it's **learning what your loop gets wrong**.

---

## 5. Minimum Viable Loop (Anatomy)

```text
TRIGGER        →  cron, webhook, file watcher, or CI event
INTENT         →  what "done" means (one sentence)
CONTEXT BUNDLE →  which files, tickets, logs, prior runs to attach
AGENT RUN      →  tools + skills + sub-agent split (maker vs. checker)
GRADER         →  how you decide "pass / retry / escalate"
STATE WRITE    →  append to STATE.md / Linear / DB so next run has memory
NOTIFY         →  Slack / email / dashboard when done or blocked
```

Every block above is a place to fail. Test each independently.

---

## 6. Seven Starter Loops

Pick **one** to start — the most painful recurring task:

| Pattern | Cadence | Autonomy |
| --- | --- | --- |
| Daily Triage | 1d–2h | L1 report |
| PR Babysitter | 5–15m | L1 watch |
| CI Sweeper | 5–15m | L2 cautious |
| Dependency Sweeper | 6h–1d | L2 patch-only |
| Changelog Drafter | 1d or tag | L1 draft |
| Post-Merge Cleanup | 1d–6h | L1 off-peak |
| Issue Triage | 2h–1d | L1 propose-only |

Run it at **L1** for at least one week before letting it touch code.

---

## 7. The Verification Sub-Loop (Always Present)

Every loop needs a checker that is **not** the maker:

```text
# 1. Same agent, different prompt + rubric   — fast, weak signal
# 2. Different model as grader               — stronger, costs more
# 3. Tests + typecheck + lint as grader      — strongest, only works for code
```

Start with (3). Add (1) when tests aren't enough. Add (2) for high-stakes merges.

---

## 8. Pre-L2 Promotion Checklist

Before promoting any loop from L1 to L2:

```text
# 1. Stopping rule        — max retries, max tokens, max wall-clock
# 2. Denylist             — no `rm -rf /`, no force-push to main, no prod DB writes
# 3. Idempotency          — running twice doesn't double-charge users
# 4. Observability        — every run, every token, every decision visible
# 5. Kill switch          — one env var flips it off
# 6. State on disk        — you can `git diff` the last run
# 7. Failure routing      — failures go to YOU, not silently to main
```

---

## 9. The Three Debts

Real and they accumulate:

```text
# 1. Verification debt    — every loop needs your review; budget for it
# 2. Comprehension debt   — read the diffs, or you won't understand your own codebase in 6 months
# 3. Intent debt          — if you can't state what "good" looks like, the loop optimizes something else
```

Pay them weekly, or pay compound interest forever.

---

## 10. The Daily Rhythm

A working loop engineer's day:

```text
Morning    read the loop reports (L1), not your inbox
           promote or kill loops based on last 24h
Mid-day    review L2 PRs the loops opened
           fix one thing in the loop config, not the code
Afternoon  one hour on a new loop (L1 only)
           one hour writing/curating skills
Evening    loops run unattended; you watch the dashboards
```

Your job shifts from *doing the work* to *making the work easier to do automatically*.

---

## 11. Anti-Patterns

- **Prompting in chat, then "I'll loop it later"** — you never will. Loop the first one in day one.
- **One mega-loop that does everything** — build small loops that compose.
- **Skipping L1** — you'll discover your rubric is wrong *during* the first auto-merge.
- **No state file** — every loop without persistent state forgets its own history.
- **Looping judgment calls** — triage, yes. Architecture, no. Stay in the loop's lane.
- **Trusting your own maker as the grader** — the model that wrote the code is biased toward it.

---

## 12. Quick Start (30 Minutes)

```bash
# # 1. Install a starter kit
npx @cobusgreyling/loop init . --pattern daily-triage --tool claude-code

# # 2. Generate the audit / readiness score
npx @cobusgreyling/loop doctor .

# # 3. Read the Loop Design Checklist
cat .loop/CHECKLIST.md

# # 4. Dry-run once
npx @cobusgreyling/loop run --dry-run

# # 5. Schedule it (L1 only)
npx @cobusgreyling/loop schedule --pattern daily-triage --level L1

# # 6. After one week of clean L1 reports, promote to L2
npx @cobusgreyling/loop promote daily-triage --to L2
```

---

## 13. What "Good" Looks Like in 90 Days

- 5–8 small loops running unattended
- Your inbox is mostly loop reports, not ad-hoc requests
- You spend ~60% of your time on **loop design and skill curation**, ~40% on edge cases the loops escalate
- You can take a day off and the team's PR queue still moves
- You understand your codebase *better* than before, because you read every diff a loop opens

---

## Sources

- [Addy Osmani — Loop Engineering](https://addyosmani.com/blog/loop-engineering/) — six-component breakdown, the Boris Cherny quote, end-to-end example
- [LangChain — The Art of Loop Engineering](https://www.langchain.com/blog/the-art-of-loop-engineering) — four-loop taxonomy (Agent, Verification, Event-Driven, Hill Climbing)
- [kilo.ai — What Is Loop Engineering?](https://kilo.ai/articles/what-is-loop-engineering) — five-stage inner loop + five concrete patterns + failure modes
- [IBM Think — Loop Engineering](https://www.ibm.com/think/topics/loop-engineering) — industry framing
- [cobusgreyling/loop-engineering (GitHub)](https://github.com/cobusgreyling/loop-engineering) — patterns + CLI tooling
- [Pragmatic Engineer newsletter](https://newsletter.pragmaticengineer.com/p/what-is-loop-engineering) — broader industry commentary
- [Addy Osmani — Agent Harness Engineering](https://addyosmani.com/blog/agent-harness-engineering/) — the layer *below* loops