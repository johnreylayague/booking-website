# Known Errors

Bug memory for automated runs. Looked up by exact error string when an error occurs;
appended to after a non-obvious fix.

## How this file is used

**Read** — when an error occurs, grep this file for the exact error string before
attempting any fix. A match means someone already solved this.

**Write** — append an entry only if the bug was non-obvious, took more than one attempt,
and could plausibly happen again. Skip typos and one-offs; they drown the signal.

**Delete** — when a root cause is permanently fixed in code, remove the entry. Do not
keep it as history. A log that only grows stops being read.

**Invalidated by** — every entry names the file whose change makes it suspect. If that
file has changed since the Confirmed date, re-verify before trusting the fix. This is
what stops entries rotting silently.

## Entry format

```
## <exact error string, verbatim>
- **Root cause**: what actually caused it (file:line)
- **Fix**: what resolved it
- **Invalidated by**: path/to/file.ts
- **Confirmed**: YYYY-MM-DD
```

---

## pool timeout: failed to retrieve a connection from pool

- **Root cause**: `lib/prisma.ts:33` constructs `new PrismaClient()` with no `globalThis`
  cache. In Next.js dev every hot reload builds a fresh pool of 5 and abandons the
  previous one. Observed 50 idle connections four minutes after a container restart —
  ten leaked pools, one per reload.
- **Tell**: `active=0 idle=0` in the error means the pool is empty and the database is
  refusing connections. `active=5` means something else — genuinely busy, look at slow
  queries instead.
- **Fix**: `docker compose restart mariadb`, then restart the dev server — leaked pools
  live in the Node process, so the container restart only clears one side. This is a
  symptom fix. The durable fix is a `globalThis` singleton guard in `lib/prisma.ts`.
- **Never**: `docker compose down -v`, `docker volume rm`, or anything else that removes
  the `mariadb_data` volume. That destroys the dev database.
- **Invalidated by**: `lib/prisma.ts`
- **Confirmed**: 2026-08-06
