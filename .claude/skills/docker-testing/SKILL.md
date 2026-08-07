---
name: docker-testing
description: Use when testing or diagnosing container failures — MariaDB health, docker-compose service failures, connection issues, and database restart recovery.
---

# Docker Testing

## Trigger
When the QA agent needs to:
- Verify MariaDB container is healthy before testing
- Diagnose why a server action failed with a DB connection error
- Confirm that `docker compose restart mariadb` resolves the "Aborted connection" issue
- Verify the DB recovers correctly after a restart
- Check logs for container-level errors
- Verify data persists across restarts (no data loss on `restart`, data loss on `down -v`)

## When NOT to invoke
- General app testing → use the appropriate skill for the feature
- This skill is specifically for container/DB diagnostic flows

## Procedure

1. **Check container health**:
   ```
   docker compose ps mariadb
   # Expected: "healthy" status, uptime > 0
   ```
2. **If unhealthy or exited**:
   - Run `docker compose logs mariadb --tail 50`
   - Identify the root cause (OOM, disk full, corruption, config error)
   - If it matches the "Aborted connection" pattern → proceed to step 3
   - If different error → file a bug with logs, do NOT restart blindly
3. **MariaDB restart-and-retry** (the encoded hot-path trap):
   ```
   docker compose restart mariadb
   # NEVER: docker compose down -v, docker volume rm, docker system prune
   ```
4. **Wait for healthy** (bounded retry):
   ```
   for i in {1..30}; do
     docker compose exec mariadb mysqladmin ping -uroot -p"$DB_PASSWORD" && break
     sleep 1
   done
   ```
5. **Retry the server action** — exactly once.
6. **If recovery succeeds** → append "auto-recovered from MariaDB aborted connection" to the report.
7. **If recovery fails** → file a bug with: restart count, log excerpt, DB state, attempt evidence.
8. **Escalation** — if 2 restarts occurred within 10 minutes → escalate to human immediately.

## The MariaDB "Aborted connection" pattern
Signal regex: `Aborted connection \d+ to db: 'court_booking' user: '[^']+' host: '[^']+' \(Got an error reading communication packets\)`

This is a known MariaDB pool-leak issue. The fix is `restart`, not `down -v`. See `docs/memory/known-errors.md`.

## Critical rules
- **NEVER** `docker compose down -v` — destroys the `mariadb_data` named volume and all data
- **NEVER** `docker volume rm mariadb_data` — same as above
- **NEVER** `docker system prune` — too broad, could affect other containers
- Only `restart` is safe for this issue

## Reusable references
- Docker compose: `docker-compose.yaml`
- Known errors: `docs/memory/known-errors.md`
- `.env` for `DB_PASSWORD`

## Output
- Container health status
- Restart performed: yes/no
- Retry result: succeeded / failed
- Data persistence check
- Log excerpt (if error)
- Escalation: yes/no
- Bugs filed with evidence
