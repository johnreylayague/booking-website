verify again if all goal has meet , no errors no lint errors,type errors, next js errors, all functionsality we implemented are working for example inputs, buttons and others that handle events and check if there is no loop happeneing check server dev logs if query keeps looping, for errors like connection pool limit related to database, you can find the .yaml docker and check the network restart the database, using playwright playwright-e2e

=---------------------------

what should be the slash goal prompt for this?
what are the commands you will run ? and wil you do something to the database ?

Drafting the goal-driven prompt now as the plan file.

verify again if all goal has meet , no errors no lint errors,type errors, next js errors, all functionsality are working using playwright playwright-e2e

Don't ask questions. make your best assumptions

docs\notes\server-action-client-flow.md

# MariaDB Connection Recovery (Docker)

## Where the connection details live

Do not guess or hardcode these — read them.

| What                                                                      | Source                                                        |
| ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Compose project name, service name, image, port mapping, volume           | `docker-compose.yaml` (project root)                          |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DATABASE_URL` | `.env` (gitignored — never print the values)                  |
| How the app builds the pool                                               | `lib/prisma.ts` — `PrismaMariaDb` adapter + `connectionLimit` |

`docker-compose.yaml` defines a single service, `mariadb`, whose host port comes from `${DB_PORT}` in `.env`. `.env` is the only place the two sides are tied together, so if a connection fails, check that `DB_PORT` still matches the published port.

Derive the container name rather than assuming it — it is `<compose-project>-<service>-<index>`, so it changes if `name:` in `docker-compose.yaml` changes:

```bash
docker compose ps --format "{{.Name}}" mariadb    # e.g. booking_website-mariadb-1
```

Every command below uses the service name `mariadb` where possible for exactly this reason. Where a container name is required (`docker exec`), substitute the value from the command above.

## Symptom

A Prisma connection-pool timeout. Recognize it by this signature — from `next-devtools` MCP `get_errors`, the dev-server console, or a failing server action:

```
DriverAdapterError: pool timeout: failed to retrieve a connection from pool after 10001ms
    (pool connections: active=0 idle=0 limit=5)
```

Key tell: **`active=0 idle=0`**. The pool is empty and cannot open a connection — the database is refusing new ones. That is different from `active=5`, which means the pool is genuinely busy and points at slow queries instead.

The stack usually surfaces in `app/layout.tsx` (`RootLayout` → session lookup), which runs before feature code. **Do not** start debugging the feature you were working on. It is not the cause.

## Fix: restart the container

Run this immediately. Do not stop to ask — restarting a local dev database is non-destructive, because the data lives in the `mariadb_data` named volume (`docker-compose.yaml:11-12`) and `restart` does not touch volumes.

```bash
docker compose restart mariadb
```

Run it from the project root, where `docker-compose.yaml` lives. That file declares one service, `mariadb`, under compose project `booking_website`, so the container resolves to `booking_website-mariadb-1`. Prefer the service name above; `docker restart $(docker compose ps --format "{{.Name}}" mariadb)` is a fallback if compose cannot resolve the project.

Then confirm it came back healthy before retrying the failed work:

```bash
docker compose ps        # expect: booking_website-mariadb-1  Up (healthy)
```

**Also restart the Next.js dev server.** The leaked pools live inside the Node process; the container restart clears the server side only.

### Never use these

`docker compose down -v`, `docker volume rm`, or anything else that removes `mariadb_data`. Those destroy the dev database and force a full re-seed. `restart` is the only sanctioned recovery command.

## Diagnose before and after

Count connections by state. Run this before restarting to capture evidence, and after to confirm recovery:

```bash
PW=$(grep -E '^DB_PASSWORD=' .env | cut -d= -f2- | tr -d '"\r')
docker exec -e MYSQL_PWD="$PW" booking_website-mariadb-1 \
  mariadb -uroot -e "SELECT COMMAND, COUNT(*) AS conns, MAX(TIME) AS oldest_s FROM information_schema.PROCESSLIST GROUP BY COMMAND;"
```

Reading the result: many rows in `Sleep` that never shrink means connections are being leaked, not used. `@@max_connections` is 151 and `@@wait_timeout` is 28800 (8 hours), so leaked connections are not reaped on their own.

`MYSQL_PWD` keeps the password out of the command line and out of the output. `.env` is gitignored (`.gitignore:37`) — never echo `$PW`, and never paste a password into a plan file, commit message, or chat.

## Direct SQL access

Use this when the `mysql` MCP is unavailable, or when a statement it refuses is needed — the MCP's `run_select_query` accepts only `SELECT`, so session variables like `SELECT @@max_connections` and all non-`SELECT` statements must go through `docker exec`:

```bash
PW=$(grep -E '^DB_PASSWORD=' .env | cut -d= -f2- | tr -d '"\r')
DBN=$(grep -E '^DB_NAME=' .env | cut -d= -f2- | tr -d '"\r')
docker exec -e MYSQL_PWD="$PW" booking_website-mariadb-1 mariadb -uroot -D "$DBN" -e "<SQL>"
```

Append `2>&1 | grep -v "Using a password"` to suppress the harmless client warning.

This is for **read-only diagnosis**. The Prisma Migration Rules above still apply in full: never use this path to alter schema or force a migration to succeed.

## Root cause — the restart is a symptom fix

Report it, do not silently paper over it. `lib/prisma.ts:33` constructs the client with no singleton guard:

```ts
const adapter = new PrismaMariaDb({ ..., connectionLimit: 5 });  // lib/prisma.ts:30
const prisma = new PrismaClient({ adapter });                    // lib/prisma.ts:33
```

There is no `globalThis` cache, so in Next.js dev **every hot reload builds a fresh client with a fresh pool of 5** and abandons the previous one. Observed: 50 idle connections four minutes after a container restart — exactly 10 leaked pools, one per reload. The container restart clears them; the next 10 reloads recreate them.

So after restarting, always:

1. Report that the restart was a symptom fix, and the connection count observed.
2. Point at `lib/prisma.ts:33` and the missing `globalThis` singleton as the durable fix.

Do not implement that fix as a drive-by. It is its own task and needs its own plan and approval (see Phase 5).

---

# Debugging Workflow

When debugging:

Do not immediately fix the error.

Follow:

1. Observe the problem
2. Reproduce the issue
3. Gather evidence
4. Inspect logs and errors
5. Trace execution flow
6. Identify possible root causes
7. Validate the hypothesis
8. Implement the fix
9. Verify the fix
10. Check regressions

Never confuse symptoms with root causes.
