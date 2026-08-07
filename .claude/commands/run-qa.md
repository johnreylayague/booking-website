---
name: run-qa
description: Run the QA Engineer agent to test the app. Optionally scope to a specific area, route, or bug ID.
---

# /run-qa

Spawns the **qa-engineer** agent to test the booking website like a real user trying to break it.

## Usage

```
/run-qa [scope]
```

## Arguments

- `scope` — optional. Narrow the QA session to:
  - A specific route: `/customer/bookings`
  - A specific area: `auth`, `booking`, `admin`, `docker`
  - A specific bug ID: `QA-001`
  - `full` — run the complete QA session (default if no scope given)

## What it does

1. **Pre-flight** — reads `docs/testing/*` and verifies runtime (DB, dev server)
2. **Feature discovery** — walks `app/**/page.tsx` and `app/**/route.ts`
3. **Skills invoked** — only the relevant subset from the 15 QA skills
4. **Server-log tailing** — always-on after every server action
5. **MariaDB triage** — auto-restart on "Aborted connection" pattern (never `down -v`)
6. **Bug reports** — 9-field template, severity P0–P3
7. **Final report** — mirrors `docs/tracker/handoff/<branch>/3-verify.md` structure

## Examples

```
/run-qa
/run-qa /customer/bookings
/run-qa auth
/run-qa docker
```

## Notes

- The QA agent does **not** write code or modify `tests/`
- MariaDB restart-escalation: 1/hour = normal, 2 in 10 min = human
- `lib/mock-data.ts` build failure is a known baseline — never marked as regression
