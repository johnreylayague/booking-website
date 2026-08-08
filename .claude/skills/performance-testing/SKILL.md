---
name: performance-testing
description: Use when measuring page load time, server action latency, pagination N+1 problems, repeated request loops, and concurrent action race conditions.
---

# Performance Testing

## Trigger
When the QA agent suspects or needs to verify:
- A page load is slow (>2s to interactive)
- A server action takes >1s to respond
- Pagination causes N+1 queries (page 1 = 1 query, page 10 = 10 queries)
- Repeated requests create a loop (navigating to `/admin/pages?page=1` re-fires the same query indefinitely)
- Two concurrent booking submissions for the same slot race to the DB (only one should win)
- A long list renders hundreds of DOM nodes without virtualization
- A component re-renders excessively on state change

## When NOT to invoke
- Testing UI visual correctness → use `ui-testing`
- Testing DB consistency → use `database-testing`
- Testing auth flows → use `authentication-testing`
- General exploratory → use `exploratory-testing`

## Procedure

1. **Set up timing** — in browser devtools Network tab or via `console.time` in a Playwright script:
   ```
   console.time('pageLoad');
   await page.goto('http://localhost:3000/courts');
   console.timeEnd('pageLoad');
   ```
2. **Server action timing** — wrap server action calls with timing:
   ```
   const start = Date.now();
   await page.click('[data-testid="book-submit"]');
   await page.waitForResponse(r => r.url().includes('/api'));
   console.log('Server action took', Date.now() - start, 'ms');
   ```
3. **Pagination N+1 test** — navigate pages 1, 2, 3; capture DB query count per page (via `mcp__next-devtools__nextjs_call get_errors` or MariaDB `SHOW PROCESSLIST`):
   - If page N always fires the same number of queries regardless of page size → healthy
   - If page N fires N×base_queries → N+1 problem
4. **Request loop detection** — monitor Network tab while on the target page. If the same request fires >5 times with no navigation → loop bug.
5. **Concurrent race test** — open two Playwright contexts, login as two different customers, simultaneously submit booking for the same slot:
   - Exactly one should succeed with 200
   - The other should get 409 or 422 (slot taken)
   - If both get 200 → race condition bug
6. **DOM node count** — for long lists, evaluate `document.querySelectorAll('tr, li, [role="listitem"]').length`. >500 without virtualization → performance issue.
7. **mcp__next-devtools__nextjs_call get_errors** — check for server errors, unhandled promise rejections, or repeated render cycles.

## Timing thresholds
- Page interactive: <2s
- Server action: <1s
- API response: <500ms
-超过这些阈值 → file a performance bug

## Reusable references
- App routes: `docs/testing/APP_MAP.md`
- Test users: `docs/testing/TEST_USERS.md`
- Helpers: `tests/helpers.ts`

## Output
- Per-page: load time (ms), interactive time (ms)
- Per server action: latency (ms)
- Pagination query count per page
- Request loop: detected / not detected
- Concurrent race: result (safe / race condition)
- DOM node count for long lists
- Bugs filed with timing evidence
