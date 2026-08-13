# Add MCP-Prerequisites Section to engineering-workflow SKILL.md

**Goal:** Add a new "Phase 0.5 — MCP Prerequisites" section to `.claude/skills/engineering-workflow/SKILL.md` documenting the three MCPs configured in `.mcp.json` (excluding Prisma), how to check their connections, and when to use each one.

**Why:** The user wants engineers to use up-to-date MCP-backed tooling (shadcn registry, Next.js bundled docs, MySQL) instead of relying on training-data knowledge, which is explicitly warned against in `AGENTS.md` ("This is NOT the Next.js you know").

---

## MCP Audit Result

All three MCPs covered by this plan connect successfully on this machine. Prisma MCP is intentionally out of scope for this update.

| MCP | Purpose | Key tools | Use when |
|-----|---------|-----------|----------|
| `next-devtools` | Runtime + docs for Next.js 16.2.10 | `nextjs_index`, `nextjs_docs`, `nextjs_call`, plus 6 dev-server tools (`get_errors`, `get_routes`, `get_logs`, `get_server_action_by_id`, `get_page_metadata`, `get_project_metadata`) | Investigating Next.js behavior, errors, runtime state, current package docs |
| `shadcn` | Up-to-date shadcn registry | `get_project_registries`, `list_items_in_registries`, `search_items_in_registries`, `view_items_in_registries`, `get_item_examples_from_registries`, `get_add_command_for_items`, `get_audit_checklist` | Adding/auditing shadcn components, getting current examples & install commands |
| `mysql` | Live DB introspection and queries | `test_connection`, `list_databases`, `list_tables`, `get_database_summary`, `get_schema_rag_context`, `get_schema_erd`, `run_select_query`, `read_records`, plus plan/seed/analyze tools | Inspecting tables, exploring schema, running read queries, planning seed data |

**Connection check evidence (already performed):**
- `next-devtools`: 1 server discovered on port 3000, 6 tools returned.
- `shadcn`: `@shadcn` registry configured.
- `mysql`: `✅ Successfully connected to database in 21ms`.

---

## File Map

| File | Action |
|------|--------|
| `.claude/skills/engineering-workflow/SKILL.md` | Modify — insert new "Phase 0.5 — MCP Prerequisites" section between current Phase 0 and Phase 1 |
| `docs/superpowers/plans/2026-07-30-engineering-workflow-mcp-section.md` | Create — this plan (already exists) |

---

## Proposed SKILL.md Section (draft to be inserted)

The new section will sit between Phase 0 and Phase 1, with the following content:

````markdown
# Phase 0.5 — MCP Prerequisites

## Goal

Verify and use the MCP servers configured in `.mcp.json` before any code change. MCPs provide version-accurate docs, runtime diagnostics, and live database introspection — they are preferred over training-data recall.

## Configured MCPs (this project)

| MCP | Use for |
|-----|---------|
| `next-devtools` | Next.js runtime state, errors, routes, **version-accurate docs** (bundled in `node_modules/next/dist/docs/`) |
| `shadcn` | Up-to-date shadcn component registry, examples, install commands |
| `mysql` | Live database tables, schema exploration, read queries, seed planning |

## When to use each MCP

- **About to write/modify Next.js code** → `next-devtools` first
  - `nextjs_index` to discover the running dev server
  - `nextjs_docs` to find the matching guide in `node_modules/next/dist/docs/`
  - `get_errors` / `get_routes` / `get_logs` to inspect runtime state
- **About to add a shadcn component or modify existing UI** → `shadcn` first
  - `get_project_registries` to confirm available registries
  - `search_items_in_registries` / `view_items_in_registries` to inspect
  - `get_item_examples_from_registries` for current usage patterns
- **About to query or inspect database tables** → `mysql` first
  - `test_connection` to confirm reachable
  - `list_tables` / `get_database_summary` / `get_schema_rag_context` for schema discovery
  - `run_select_query` for read-only queries

## Connection check (do this once per session)

Before relying on an MCP, confirm it connects:

```bash
# next-devtools — discover running dev server
mcp__next-devtools__nextjs_index

# shadcn — confirm registries configured
mcp__shadcn__get_project_registries

# mysql — confirm DB reachable
mcp__mysql__test_connection
```

If any MCP fails to connect, document the failure in the work log and fall back to reading the relevant `docs/workflow/` doc or repository evidence — do not guess.

## Skip when

- The MCP is irrelevant to the task (e.g., MySQL MCP for a pure frontend change).
- The information already exists in `docs/workflow/` or the current code.
- A previous check in this session already confirmed the connection.
````

---

## Insertion Location

The new section is added **after** the existing "Phase 0 — Knowledge Discovery" section and **before** "Phase 1 — Understand". The numbering of subsequent phases is unchanged.

Anchors used:
- Insert immediately after the line `# Phase 0 — Knowledge Discovery` block's last line and before the heading `# Phase 1 — Understand`.
- Use `Edit` with `old_string` covering the boundary between Phase 0 and Phase 1 to insert the new block.

---

## Verification

After applying the edit:

1. `npm run lint -- .claude/skills/engineering-workflow/SKILL.md` — lint passes (file is markdown, lint should be a no-op).
2. Manually re-read the file to confirm:
   - Phase 0.5 appears between Phase 0 and Phase 1.
   - The three MCPs are listed with correct tools.
   - Markdown headings/spacing match surrounding style.
3. Confirm the existing phases (0–8) are unchanged.

---

## Out of Scope

- No code changes outside `SKILL.md`.
- No new tool calls during implementation — connections already verified.
- No edits to `.mcp.json` itself.
- No changes to other skills.
- **Prisma MCP is intentionally excluded from this update** — it may be added later in a separate plan.
