# 3-verify — courts-leaflet-osm

## Checks

| Check | Result | Evidence |
|---|---|---|
| Lint | pass | `npm run lint` — zero errors; `admin-courts-map.tsx` clean |
| TypeScript | pass | `npx tsc --noEmit` — zero errors in `admin-courts-map.tsx`; 8 pre-existing errors in `lib/mock-data.ts` (unchanged, not introduced here) |
| Build | blocked | `npm run build` — fails at type-check step due to pre-existing `lib/mock-data.ts` errors; `admin-courts-map.tsx` itself compiles cleanly |
| Next.js MCP (port 4000, active) | pass | `get_errors` → `configErrors: []`, `sessionErrors: []` |
| Next.js MCP (ports 3000, 3001) | stale | Ports 3000/3001 have `pid: 0` — stale server entries from other worktrees; `get_errors` returned no active errors |
| Playwright | blocked | `npx playwright test tests/admin-courts-map.spec.ts` — all 4 tests fail at login with HTTP 500; error root cause: "Jest worker encountered 2 child process exceptions, exceeding retry limit" from `20-fix-no-redirect` worktree's node_modules; sandbox pre-existing issue |
| DB MCP | pass | `mcp__mysql__test_connection` → `connected: true`, latency 28 ms |
| Prisma pool hazard | safe | Dev log (`next-development.log`) — no pool timeout or connection exhaustion errors; only pre-existing noise: missing DB env vars, image 404s |

## Details

### Lint
`npm run lint` completed with no output beyond the ESLint banner, meaning zero errors.

### TypeScript
`npx tsc --noEmit` returned 8 errors — all in `lib/mock-data.ts` and all pre-existing (lines 39, 64, 89, 114, 139, 164, 189, 214). `admin-courts-map.tsx` produced zero TypeScript errors.

### Build
`next build` compiled successfully (`✓ Compiled successfully in 30.0s`) but failed at the type-check step due to `lib/mock-data.ts`. The Leaflet/OSM swap itself introduced no new build errors.

### Next.js MCP (port 4000)
The active dev server (PID 21880, port 4000) reported zero config errors and zero session errors. Ports 3000 and 3001 are stale entries with `pid: 0` from other worktrees — they return no active errors but are not the current server.

### Playwright
Tests hit port 3000 (from `BASE = 'http://127.0.0.1:3000'` in the spec). The login `POST /api/auth/sign-in/email` returns HTTP 500 because the Jest worker infrastructure is resolving to `node_modules/next/dist/compiled/jest-worker` from the `20-fix-no-redirect` worktree. This is a sandbox pre-existing issue unrelated to the Leaflet/OSM swap.

### DB MCP
MySQL connection successful — `latency: 28ms`, `connected: true`.

### Prisma Pool
No `PrismaClientInitializationError`, `Can't reach database server`, or pool-timeout messages in `next-development.log`. The log contains only pre-existing noise (DB env var errors at startup, image 404s).

## Remaining

- Build is blocked by pre-existing `lib/mock-data.ts` type errors — this is a known issue tracked separately.
- Playwright tests require a clean sandbox server environment to run; the current failure is pre-existing infrastructure, not code-related to this swap.
