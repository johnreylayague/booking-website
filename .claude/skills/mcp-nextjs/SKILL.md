---
name: mcp-nextjs
description: Use for Next.js development operations — dev server management, routing inspection, error diagnostics, and cache management. Trigger when user uses /mcp-nextjs command or asks about Next.js dev server, routes, or errors.
---

# Next.js MCP

## Available Tools

| Operation | Tool |
|-----------|------|
| Discover dev servers | `mcp__next-devtools__nextjs_index` |
| Call Next.js MCP tool | `mcp__next-devtools__nextjs_call` |
| Get Next.js docs | `mcp__next-devtools__nextjs_docs` |

## Usage

### Discover dev servers
```
mcp__next-devtools__nextjs_index
```
Lists all running Next.js dev servers and their available MCP tools.

### Inspect a dev server
```
mcp__next-devtools__nextjs_call({ port: "3000", toolName: "get_errors" })
mcp__next-devtools__nextjs_call({ port: "3000", toolName: "list_routes" })
```

### Get Next.js documentation
```
mcp__next-devtools__nextjs_docs({ topic: "routing", project_path: "D:\\Github\\booking-website\\.claude\\worktrees\\worktree-court-booking-impl" })
```

## Common Patterns

- **Before implementing changes** — Call `nextjs_index` first to understand current runtime state
- **Get routing info** — Use `nextjs_call` with `list_routes` tool
- **Check for errors** — Use `nextjs_call` with `get_errors` tool
- **Clear caches** — Use `nextjs_call` with `clear_cache` tool
## Project Context

- Project root: `D:\Github\booking-website\.claude\worktrees\worktree-court-booking-impl`
- App directory: `app/`
- Components: `components/`
- Next.js config: `next.config.ts`
