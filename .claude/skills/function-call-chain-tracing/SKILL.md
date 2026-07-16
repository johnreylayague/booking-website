---
name: function-call-chain-tracing
description: Use when tracing a function call chain, locating callers/consumers, or finding where a function is used across the codebase.
---

# Function Call Chain Tracing

## Overview

Trace any function end-to-end using a master-orchestrator + 2-worker validation pattern. Two independent worker agents re-trace the same chain, and the orchestrator compares their results to confirm accuracy before presenting.

## When to Use

- User asks to "trace", "find callers of", "track", or "follow" a function
- Need full call chain from entry point to target and back through consumers
- Want independent cross-check validation before presenting results

## Core Pattern: Master-Orchestrator + 2-Worker

```
Master Orchestrator
  ├─ Grep → find function definition
  ├─ Spawn Worker 1 (Explore agent, parallel)
  ├─ Spawn Worker 2 (Explore agent, parallel)
  ├─ Compare results → resolve discrepancies
  └─ Present final verified chain

Worker 1 ──→ Independent trace from raw code
Worker 2 ──→ Independent trace from raw code
```

## Step-by-Step Execution

### 1. Find Function Definition

Grep for the function name:

```
grep -rn "FUNCTION_NAME" --include="*.ts" --include="*.tsx"
```

Read the file, confirm the signature.

### 2. Spawn Two Workers in Parallel

Dispatch two **Explore** agents simultaneously:

**Prompt for each worker:**
```
Trace the call chain for function: FUNCTION_NAME

Starting from the function definition at FILE:LINE, trace EVERY call site:
1. What calls this function (direct callers)
2. What this function calls (callees)
3. Any consumer paths that use its output

For each call site, show ACTUAL code lines:

FunctionName [file:LINE]
  └─ description of what it does
       └─ actual code (quoted)

Do NOT summarize. Show exact code.

Report: Complete call chain tree.
```

### 3. Compare Results

- Compare chains point-by-point
- Any discrepancy → re-trace that segment directly
- Only include what both workers agree on

### 4. Present Final Chain

Format with dividers and inline comments:

```
## Function Call Chain: functionName

EntryPoint [file:LINE]
  └─ Handler [file:LINE] // → calls doSomething, triggered by button click
─────────────────────────
  └─ Service [file:LINE] // → calls repository
─────────────────────────
    └─ DB call [file:LINE]

## Consumers
  └─ ConsumerA [file:LINE] // → uses return value
```

## Output Format Rules

- Show ACTUAL code lines at each step — no paraphrasing
- Inline comment per call site: `// → calls X, does Y`
- Insert `────────────` divider between each function/step
- Final note: "Both workers independently agreed on this chain."

## Quick Reference

| Step | Action | Tool |
|------|--------|------|
| Find function | Locate definition | Grep |
| Spawn workers | Parallel trace | Agent (Explore, x2) |
| Compare | Resolve discrepancies | Read direct |
| Present | Format final chain | (output text) |

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Summarizing instead of showing code | Quote actual lines |
| Skipping independent validation | Two workers MUST trace separately |
| Not comparing results | Master must verify both agree |
| Missing consumer paths | Search all callers, not just direct calls |
