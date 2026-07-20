---
name: end-to-end-trace
description: Use when the user wants a full end-to-end code trace of a URL path, page, or feature — showing every function call, component, server action, and DB query with actual code snippets. Trigger phrases: "trace", "end to end", "show me the flow", "walk through the code", "explore /path", "show me what happens when".
---

# End-to-End Code Trace

Produce a complete, verified end-to-end trace of a page or feature. Every hop must show the **actual code snippet** with **file path and line numbers**. No paraphrasing.

## Workflow

### Step 1 — Discover the route

1. Call `mcp__next-devtools__nextjs_index` to confirm dev server is running.
2. Call `mcp__next-devtools__nextjs_call` with `get_routes` to find the route.
3. Identify the page file: `app/<path>/page.tsx` (App Router) or `pages/<path>.tsx` (Pages Router).

### Step 2 — Read the page component

Read the page file. Identify:
- Server Component or Client Component (`"use client"`)
- Data fetching functions called directly in the component
- Child components rendered in JSX with props passed

### Step 3 — Trace each child component

For each child component:
1. Read the component file.
2. Identify event handlers → what functions they call.
3. If it calls a server action (`"use server"`), note the import path.
4. If it uses React Hook Form, note the resolver, schema, and `onSubmit` handler.
5. If it uses `useState`, note what state triggers.

### Step 4 — Trace server actions

For each server action:
1. Read the action file.
2. Note every step: validation → FK resolution → Prisma query → revalidation.
3. Quote every critical code block.

### Step 5 — Trace data queries

For each data query function:
1. Read the query file.
2. Note the Prisma model and relations used.
3. Quote the query and field mapping.

### Step 6 — Trace Prisma schema

Read `prisma/schema.prisma`. Quote the relevant model definitions, fields, and relations.

### Step 7 — Find all consumers

Use `Grep` to find every call site of each:
- Server action function
- Data query function

Report as a table: `Function | Called By | File:Line`

## Output Format

Every trace must start with a **visual flow tree** showing the exact path of execution with arrows, then show the code snippets per hop.

### Visual Flow Tree (Required at the top)

Draw the full flow as a tree with directional arrows before showing any code:

```
[User Interaction / Trigger]
  │
  └─[Component/Function] (file:line) ──── "what happens here"
       │
       └─[Child/Handler/Import] (file:line) ──── "what happens here"
            │
            ├─→[Server Action] (lib/actions/xxx.ts:X) ──── "server-side step"
            │    │
            │    ├─→[Prisma Query] ──── "DB operation"
            │    │    │
            │    └─←[Response] ──── "data returned"
            │    │
            │    └─[revalidatePath / redirect] ──── "cache invalidation"
            │
            └─←[Back to Client] ──── "UI update / state change"
```

Arrow key:
- `└─` = calls / goes to
- `├─→` = async call to server / DB
- `└─←` = response / return back
- `───` = inline comment describing what happens at that hop

### Code Snippets (After the tree)

For each hop in the tree, show the actual code:

```
---

### [HOP N] ─ [Label] ─ `file:line`

**File:** `path/to/file.tsx`

Code snippet (quote exact lines)

---

### [All Consumers Summary]

| Function | Called By | File:Line |
|---|---|---|
| ... | ... | ... |
```

## Rules

- **Visual flow tree first** — Every trace MUST open with a tree diagram showing exact direction of travel using `└─`, `├─→`, `└─←` arrows. The tree is the map; code snippets are the evidence.
- **Quote actual code** — no paraphrasing, no "it does X". Show the exact lines.
- **Cite file and line numbers** on every snippet.
- **Read every file fresh** — do not rely on memory from earlier in the session.
- **Show data flow** — from user interaction to DB write and back. Use arrows to show direction at every hop.
- **Show DB schema** — Prisma model for every table touched.
- **Show consumers** — every call site of every function in the trace.
- **No preamble** — start directly with the trace.
- **No closing** — no "let me know if you need more" etc.
- **Divisions between hops** — use horizontal rules (`---`) to separate each logical hop from the next.
- **One snippet per concept** — if a function has 3 distinct behaviors, quote each in its own block.

## Triggers

Apply this skill when the user says:
- "trace", "end to end"
- "show me the flow"
- "walk through the code"
- "explore /path", "show /admin/courts"
- "show me what happens when"
- "full trace"
- "code path"
- "do it again" (after a previous trace)
