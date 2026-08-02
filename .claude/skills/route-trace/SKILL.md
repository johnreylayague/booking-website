---
name: route-trace
description: Use when the user asks what happens when a URL is loaded, a route is visited, or a page is rendered. Produces a brief numbered sequence showing the request flow from browser → middleware → layouts → page, with one-line conditional branches for common outcomes (logged out, unauthorized, unknown path). Triggers on phrases like "what happens if I load X", "show sequence for X", "trace /admin/...", "steps when visiting X", "flow when I open X".
---

# Route Trace

## Purpose

Show what happens, step by step, when a specific URL is loaded. Brief numbered list (8–12 steps), one short line per step, with 1–2 conditional branches at the end for common alternate paths.

## When to Use

- User names a URL or route and asks what happens (`/admin/pages`, `/staff/dashboard`, `/customer/bookings`).
- User asks for a "sequence", "steps", "flow", "trace" of a route load.
- User wants to understand the auth/layout chain for a specific path.

Skip this skill when:

- The user wants a full call-chain trace (use `function-call-chain-tracing`).
- The user just wants to explain what a file does (use `concise-explainer`).
- The question is about a non-route flow (a server action, an API call, a hook).

## Workflow

1. **Identify the route** — extract the URL path from the user's request.
2. **Locate the entry points** — use `Glob` to find:
   - The page file (e.g. `app/(protected)/admin/pages/page.tsx`).
   - The layout chain (e.g. `app/(protected)/layout.tsx`, `app/(protected)/admin/layout.tsx`).
   - The middleware (e.g. `proxy.ts`).
3. **Read the layout chain** — read the outermost protected layout and the routemost sub-layout. Note the actual line numbers of `headers()`, `requirePageAccess()`, etc.
4. **Read the gate** — if a layout calls `requirePageAccess` or similar, read that file. Note each branch (no match, no session, no permission, pass).
5. **Verify with code** — `[file:line]` citations for every step. Per the `codebase-exploration` rule, do not state facts you haven't read this turn.
6. **Format the output** — see "Output Format" below.

## Output Format

```
## [URL] — sequence

1. [step 1 — one short line]
2. [step 2 — one short line]
...
N. [last step — render/send to browser]

If [condition A] → [what happens at which step] → [redirect/missing].
If [condition B] → [what happens at which step] → [redirect/missing].
```

**Style rules:**

- Numbered list, 8–12 steps typical.
- Each step is **one short line** — no nested bullets, no code blocks in the main sequence.
- Cite `[file:line]` once per step (not every clause).
- Arrows `→` for flow, not prose.
- Conditional branches at the end, **not** in the main sequence. Keep them to 1–3.
- No headings inside the answer body (per `concise-explainer`).
- Code names stay verbatim: `requirePageAccess`, `x-pathname`, `matchPage`, etc.

## Step Template

Most routes follow this skeleton. Fill in the specific values from the actual code:

1. **Browser** → `GET [URL]` (with session cookie).
2. **`proxy.ts`** → sets `x-pathname: [URL]`.
3. **`app/(protected)/layout.tsx`** runs → reads header → `requirePageAccess([URL])`.
4. **`matchPage([URL])`** → finds the `Page` row (...) or returns null.
5. **`getCurrentSession()`** → returns session or null.
6. **`getUserPermissions(uid)`** → `hasPermission(perms, [key])` → true/false.
7. **Gate returns** → layout renders `{children}`.
8. **Sub-layout** (`app/(protected)/[section]/layout.tsx`) → adds chrome.
9. **Page** (`app/(protected)/[section]/[page]/page.tsx`) → renders UI.
10. **HTML sent to browser**.

## Conditional Branches

Standard branches to consider (include only the ones that apply):

- **Logged out** → session null → redirect to `/auth/login?callbackUrl=…`.
- **Missing permission** → `hasPermission` false → redirect to `/forbidden`.
- **Unknown path under protected prefix** (e.g. `/admin/typo`) → `matchPage` null + prefix match → redirect to `/forbidden` (fail closed).
- **API route** → skip permission check, handler enforces its own auth.
- **Public route outside protected area** → no match, no protected prefix → pass through.

Pick the 1–3 most relevant for the route in question. Skip the rest.

## Example

Input: `/admin/pages`

Output:

```
## /admin/pages — sequence

1. Browser → GET /admin/pages (with session cookie).
2. proxy.ts → sets x-pathname: /admin/pages.
3. app/(protected)/layout.tsx runs → reads header → requirePageAccess('/admin/pages').
4. matchPage('/admin/pages') → finds the Page row (requiredPermissionKey = "pages.pages", routeType = "UI").
5. getCurrentSession() → returns logged-in user's session.
6. getUserPermissions(uid) → hasPermission(perms, "pages.pages") → true (assume admin) → pass.
7. Gate returns → layout renders {children}.
8. app/(protected)/admin/layout.tsx → adds sidebar + navbar.
9. app/(protected)/admin/pages/page.tsx → renders the pages list UI.
10. HTML sent to browser.

If user is logged out → step 5 returns null → step 6 redirects to /auth/login?callbackUrl=%2Fadmin%2Fpages.
If user lacks pages.pages permission → step 6 fails → redirect to /forbidden.
```

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Listing every conditional branch inline | Move them to the end as 1–3 "If X → Y" lines |
| Each step is a paragraph | One short line per step, no nested bullets |
| Paraphrasing code | Use the actual function names (`matchPage`, `hasPermission`) |
| Skipping file:line citations | Cite at least the layout file and the gate function |
| Forgetting `proxy.ts` | Always step 2 — it sets the `x-pathname` header |
| Putting conditional branches in the middle | All branches go after the main sequence |
| Adding a "summary" heading | No headings inside the answer body |
| Stating steps from memory | Read every file you cite this turn |
