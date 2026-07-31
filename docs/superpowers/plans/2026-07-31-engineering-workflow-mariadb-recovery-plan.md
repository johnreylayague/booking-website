# Add MariaDB Timeout Recovery to the Engineering Workflow Skill

## Objective

Teach the `engineering-workflow` skill how to recognize and clear MariaDB/Prisma **connection-pool timeout** errors by restarting the MariaDB Docker container, so the same diagnosis does not have to be re-derived in every future session.

Per the user's instruction: on encountering this error, restart MariaDB directly rather than stopping to ask.

## Current Behavior

`.claude/skills/engineering-workflow/SKILL.md` has no database-recovery guidance. Its only DB section is **Prisma Migration Rules** (`:611-675`), which covers schema changes only and explicitly excludes runtime concerns:

> These rules apply whenever the task touches `prisma/schema.prisma`, `prisma/migrations/`, or any database schema state. — `SKILL.md:675`

So when this error appeared earlier in this session, the recovery path had to be worked out from scratch — and the first diagnosis was **wrong** (blamed on concurrent `npm run build` runs) before evidence corrected it.

### The error, as observed

Captured via `next-devtools` MCP `get_errors` on `/admin/pages`:

```
DriverAdapterError: pool timeout: failed to retrieve a connection from pool after 10001ms
    (pool connections: active=0 idle=0 limit=5)
    at app\layout.tsx:37  RootLayout
```

### Evidence gathered (this session)

| Fact | Evidence |
| ---- | -------- |
| Container name / service | `booking_website-mariadb-1` / service `mariadb`, from `docker compose ps` and `docker compose config --services` |
| Compose file | `docker-compose.yaml:1-4` — project `name: booking_website`, one service `mariadb` |
| Port mapping | `docker-compose.yaml:9-10` — `${DB_PORT}:3306`, resolving to `3310` |
| Pool size is 5 | `lib/prisma.ts:30` — `connectionLimit: 5` |
| **No singleton guard** | `lib/prisma.ts:33` — `const prisma = new PrismaClient({ adapter })` with no `globalThis` cache |
| Leak is real | `information_schema.PROCESSLIST` showed **50 `Sleep` connections** to `court_booking` four minutes after a container restart, oldest idle 202s |
| Leak is not reaped | `@@wait_timeout = 28800` (8 hours) |
| Headroom | `@@max_connections = 151` |

50 ÷ 5 = exactly 10 leaked pools — one per Next.js hot reload since the restart. `active=0 idle=0` (rather than `active=5`) confirms the newest pool was *empty and unable to create* a connection, not busy.

### Why a restart is the right immediate action but not the fix

Restarting the container drops the leaked connections and unblocks work immediately. It does **not** stop the leak, which returns after enough hot reloads. The durable fix is the standard Next.js `globalThis` singleton in `lib/prisma.ts`.

The skill already warns *"Never confuse symptoms with root causes."* (`SKILL.md:698`), so the new section must state plainly that the restart is a symptom fix and point at the root cause — otherwise it would contradict the document it lives in.

## Approach

Insert one new top-level section, **`# MariaDB Connection Recovery (Docker)`**, between the end of Prisma Migration Rules (`## Scope`, `:673-675`) and `# Debugging Workflow` (`:679`).

That position is deliberate: it sits with the other database rules, and immediately before the debugging workflow that would otherwise send the agent hunting for a code bug that isn't there.

The section contains only commands verified working in this session:

- symptom recognition (the exact error signature to match on)
- the diagnostic query (connection count by state)
- the restart command
- the direct `docker exec` connection recipe, for when the MySQL MCP is unavailable or a non-`SELECT` statement is needed
- an explicit root-cause pointer to `lib/prisma.ts`

### Alternatives rejected

| Alternative | Why rejected |
| ----------- | ------------ |
| Add to `CLAUDE.md` | The user asked specifically for the `engineering-workflow` skill; `CLAUDE.md` already delegates detail to skills and `docs/workflow/` |
| Add to the `mcp-mysql` skill | That skill is about MCP tool usage; this is container lifecycle recovery, and the MySQL MCP cannot restart a container |
| New `docs/notes/` file | Splits the knowledge away from the workflow that needs it; the user named the skill explicitly |
| Extend Phase 0.5 MCP Prerequisites | That phase is a pre-flight connectivity check, not an error-recovery procedure |

### Behavior encoded: restart without asking

The user's instruction is *"can you just connect to docker and restart the mariadb"*. The section therefore instructs the agent to restart immediately and **report afterward**, rather than pausing for approval. Restarting a local dev database is non-destructive — the data lives in the `mariadb_data` named volume (`docker-compose.yaml:11-12`), which a `restart` does not touch.

Guardrail included: `docker compose restart` only. `down -v`, `rm`, and any volume-removing command stay prohibited, since those would destroy the dev database.

## Affected Files

| File | Change |
| ---- | ------ |
| `.claude/skills/engineering-workflow/SKILL.md` | Insert one new section, `# MariaDB Connection Recovery (Docker)`, after `## Scope` (`:675`) and before `# Debugging Workflow` (`:679`) |

One file. Documentation only — no application code, no schema, no migration.

## Steps

- [x] 1. Insert the new `# MariaDB Connection Recovery (Docker)` section into `.claude/skills/engineering-workflow/SKILL.md` between line 675 (`## Scope` body) and line 679 (`# Debugging Workflow`), containing: symptom signature, diagnostic query, restart command, `docker exec` connection recipe, root-cause pointer to `lib/prisma.ts:30-33`, and the destructive-command guardrail.
- [x] 2. Verify the heading outline still parses and the new section landed in the intended position.
- [x] 3. Re-run the documented commands verbatim from the file to confirm every one works as written (no typos, correct container name, correct env-var extraction).

## Risks

| Risk | Severity | Mitigation |
| ---- | -------- | ---------- |
| Container name `booking_website-mariadb-1` is derived from the compose project name and would change if `docker-compose.yaml:1` changed | Low | Section leads with `docker compose restart mariadb`, which resolves the service by name and is immune to container renaming; the explicit container name is given only as a fallback |
| Encoding "restart without asking" could surprise the user later | Low | Explicitly requested. Scoped to `restart` only, and the section requires reporting the action and the connection count afterward |
| An agent treats the restart as the complete fix and never addresses the leak | Medium | The section is explicitly titled a symptom fix and ends by pointing at `lib/prisma.ts:33`; it also instructs reporting the leak count so it stays visible |
| Password handling in the documented `docker exec` recipe | Low | Recipe reads `DB_PASSWORD` from `.env` into a shell variable and passes it via `MYSQL_PWD`, so it never appears in the command line or in output. `.env` is gitignored (`.gitignore:37`) |
| The skill file grows longer | Low | ~45 lines added to an ~860-line document |

## Verification Strategy

No `tsc`, no `lint`, no `build` — this change touches no TypeScript and no application code.

```bash
# 1. Section landed in the right place
grep -n "^# \|^## " .claude/skills/engineering-workflow/SKILL.md | sed -n '/Scope/,/Debugging/p'

# 2. Every documented command still works, run verbatim from the file
docker compose config --services          # → mariadb
docker compose ps                          # → booking_website-mariadb-1  Up (healthy)

# 3. The diagnostic query from the new section
PW=$(grep -E '^DB_PASSWORD=' .env | cut -d= -f2- | tr -d '"'\''\r')
docker exec -e MYSQL_PWD="$PW" booking_website-mariadb-1 \
  mariadb -uroot -e "SELECT COMMAND, COUNT(*) FROM information_schema.PROCESSLIST GROUP BY COMMAND;"
```

Confirm the connection count is reported and that no password is echoed in any output.

## Deviations

Implementation matched the plan. Two refinements, both verified before being written into the skill:

- **Simplified the password-extraction recipe.** The plan quoted the recipe used earlier in the session, `tr -d '"'\''\r'`, which strips single quotes as well but is near-unreadable in a documentation code block. Tested the simpler `tr -d '"\r'` against the live container first — it works (`SELECT 'simpler recipe works'` returned successfully) because `.env` uses unquoted or double-quoted values. Documented the simpler form.

- **Added a "restart the dev server too" instruction, not in the plan.** The plan only covered the container. But the leaked pools live in the Node process, so a container restart alone leaves the dev server holding dead handles. Omitting this would have made the documented procedure incomplete. Added under `## Fix: restart the container`.

### Verification results

Section landed at `SKILL.md:679`, between Prisma Migration Rules (`:611-675`) and Debugging Workflow (`:764`) — the intended position.

Every command in the new section was executed verbatim:

| Command | Result |
| ------- | ------ |
| `docker compose config --services` | `mariadb` ✓ |
| `docker compose ps` | `booking_website-mariadb-1  mariadb  Up (healthy)` ✓ |
| Diagnostic connection-count query | Returned `COMMAND / conns / oldest_s` ✓ |
| Direct SQL access recipe | Returned `max_conn=151`, `wait_timeout=28800` ✓ |
| `docker compose restart mariadb` | Container restarted, returned to `healthy` ✓ |

No password appeared in any command line or output — `MYSQL_PWD` worked as documented.

### Live confirmation of the root cause

The restart was exercised for real rather than assumed, and the numbers confirm both the fix and the underlying leak:

| Moment | Idle (`Sleep`) connections | Oldest idle |
| ------ | -------------------------- | ----------- |
| Session start (≈4 min after the user's own restart) | 50 | 202s |
| ~9 minutes later, before this restart | **61** | 763s |
| Immediately after `docker compose restart mariadb` | **16** | 116s |

61 → 16 proves the restart clears leaked connections. The 16 that reappeared within roughly two minutes — about three fresh pools of `connectionLimit: 5` — are the leak from `lib/prisma.ts:33` regenerating in real time, exactly as the new section describes. The restart is confirmed a symptom fix.

**Outstanding, not addressed here:** the `globalThis` singleton in `lib/prisma.ts`. It is a separate task requiring its own plan and approval, as the new section itself instructs.

### Post-approval amendment — "Where the connection details live"

The user reviewed the delivered section and pointed out a real gap: it named `booking_website-mariadb-1`, service `mariadb`, and cited `docker-compose.yaml:11-12` for the volume, but never told the reader that the connection details **come from** `docker-compose.yaml` and `.env` — and it hardcoded the container name, which breaks the moment `name:` in the compose file changes.

Amended `SKILL.md` (now `:681`) with a `## Where the connection details live` subsection placed ahead of `## Symptom`:

- source table — `docker-compose.yaml` for project/service/port/volume, `.env` for `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DATABASE_URL` (key names only; values never printed), `lib/prisma.ts` for how the pool is built
- the note that `.env`'s `DB_PORT` is the only thing tying the app to the published container port, so a mismatch there is a likely cause of connection failure
- a derivation command replacing the hardcoded name: `docker compose ps --format "{{.Name}}" mariadb`

Also replaced the hardcoded fallback `docker restart booking_website-mariadb-1` with the derived form `docker restart $(docker compose ps --format "{{.Name}}" mariadb)`.

Both verified by execution: the derivation command returns `booking_website-mariadb-1`, and the derived fallback restart command successfully restarted the container. Final outline: `:679` section root, `:681` connection details, `:701` symptom, `:714` fix, `:736` diagnose, `:750` direct SQL, `:764` root cause, with `# Debugging Workflow` intact at `:784`.
