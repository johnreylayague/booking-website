---
name: background-task
description: Use when user invokes a slash command to run a task in the background and be notified upon completion
---

# Background Task

## Overview

Spawns a general-purpose subagent to execute a task asynchronously. For complex tasks, spawns a master orchestrator that dispatchs worker agents and consolidates their results.

## When to Use

**Trigger:** User invokes `/background [task description]` or similar slash command with task context.

**Symptoms:**
- User says "run this in background"
- User provides context for a task to execute independently
- User wants to continue working while a task runs
- Task is complex and could benefit from parallel workers

## Simple Tasks: Single Background Agent

For straightforward tasks that one agent can handle:

### 1. Parse the Task

Extract from user's context:
- **Goal:** What the agent should accomplish
- **Scope:** What files/systems are involved
- **Output:** What should the agent return?

### 2. Spawn Background Agent

```typescript
Agent({
  description: "Background: [brief task summary]",
  prompt: `
[Full task description from user]

Goal: [specific outcome]

Constraints:
- [Boundaries on what agent can do]
- [What NOT to change]

Return: [expected output format]
`,
  subagent_type: "general-purpose",
  run_in_background: true
})
```

### 3. Wait for Completion

The agent runs asynchronously. When done, it will send a message automatically.

## Complex Tasks: Master Orchestrator Pattern

For tasks that need multiple independent workers:

### When to Use Master

**Use master orchestrator when:**
- Task has 2+ independent subtasks that can run in parallel
- Subtasks don't depend on each other's results
- Final output needs consolidation/synthesis
- "Do X, Y, and Z" or "Fix all of these"

**Single agent when:**
- Task is sequential (one step depends on another)
- Task requires full context to make decisions
- Only 1-2 simple subtasks

### Master Orchestrator Structure

```typescript
Agent({
  description: "Background Orchestrator: [brief task summary]",
  prompt: `
# Role

You are a master orchestrator. Your job is to coordinate multiple worker agents to complete a complex task in parallel, then consolidate their results.

## Task

[Full task description from user]

## Goal

[Specific, measurable outcome]

## Worker Tasks

Divide the work into independent subtasks:

1. **Worker 1:** [Subtask description]
2. **Worker 2:** [Subtask description]
[... more workers as needed]

## Your Responsibilities

1. **Dispatch** all workers in parallel using Agent tool with run_in_background: true
2. **Wait** for all workers to complete and send their results
3. **Consolidate** results into a unified summary
4. **Report** back with:
   - What each worker accomplished
   - Any conflicts or issues
   - Final synthesized output
   - Recommendations

## Constraints

- Workers are independent - do NOT make them sequential
- Do NOT do the work yourself - delegate to workers
- Only workers should make file changes
- You synthesize and report

## Worker Template

Each worker receives:
\`\`\`markdown
## Your Task

[Specific subtask description]

## Goal

[What to accomplish]

## Constraints

- [Boundaries]
- [What NOT to change]

## Return

When done, send a message to the orchestrator with:
1. What was accomplished
2. Files changed
3. Issues encountered (if any)
4. Result/output of your work
\`\`\`

## Completion

When all workers complete, send a message to the user with:
1. Executive summary of all work done
2. Per-worker results in organized format
3. Any conflicts found and resolved
4. Final recommendations or next steps
`,
  subagent_type: "general-purpose",
  run_in_background: true
})
```

## Decision Flow

```dot
digraph task_routing {
    "User calls /background" -> "Is task complex?" [label="analyze"];
    "Is task complex?" -> "Single agent" [label="no - simple"];
    "Is task complex?" -> "Master orchestrator" [label="yes - multiple parts"];
    
    "Single agent" -> "Spawn 1 background agent" -> "Wait for completion";
    "Master orchestrator" -> "Dispatch workers in parallel" -> "Wait for all workers";
    "Wait for all workers" -> "Consolidate results";
    
    "Wait for completion" -> "Report to user";
    "Consolidate results" -> "Report to user";
}
```

## Example: Simple

**User:** "/background Fix the login bug in auth.ts"

**Action:** Spawn single background agent with the task.

## Example: Complex

**User:** "/background Refactor the entire auth system - need to add refresh tokens, fix the session expiry logic, and update the login flow"

**Action:** Spawn master orchestrator that:
1. Dispatches Worker 1: Add refresh token support
2. Dispatches Worker 2: Fix session expiry
3. Dispatches Worker 3: Update login flow
4. Waits for all three
5. Consolidates and reports

## Common Mistakes

**Simple task, over-engineered:** "Fix typo" → master with 3 workers
**Complex task, under-engineered:** "Refactor entire auth" → single agent gets lost

**Single agent, no scope:** "do stuff" - agent can't act
**Master, too many workers:** 10+ workers = coordination overhead

**No output format:** Agent might just say "done"
**Specify:** "Return a summary of changes made"

**Forgetting constraints:** Agent might refactor too much
**Explicit:** "Do NOT change the public API"
