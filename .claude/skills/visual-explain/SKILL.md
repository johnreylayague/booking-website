---
name: visual-explain
description: >-
  Use when the user wants a concept rendered as a styled browser page — either
  reactively ("show me visually", "give me a visual", "explain visually", "open
  it in the browser", "let me see it in the browser", "make a diagram", "draw
  this", "render this") or proactively when a topic would land better as a
  visual walkthrough than as chat text. Drives the explainer/ FastAPI engine:
  checks for existing content/<slug>.yaml, drafts it if missing using the 8
  block types from .claude/docs/superpowers/specs/2026-06-26-explainer-design.md,
  hand-drafts SVGs into images/, validates with `python -m explainer validate`,
  starts the server in background (port 9876-9880 fallback, auto-opens browser),
  and reports the URL. Skip when user wants a chat-only answer; if a concept
  page already exists, ask whether to reuse it.
---

# Visual Explain Skill

## When to Use

**Reactive triggers** — the user says one of:

- "show me visually" / "give me a visual" / "explain visually" / "explain with visuals"
- "open it in the browser" / "let me see it in the browser" / "show me in browser"
- "make a diagram" / "draw this" / "give me a diagram"
- "render this" / "I want to see this"

**Proactive triggers** — Claude recognizes a topic would land better as a visual walkthrough than as chat text. Examples: history of X, how Y works, comparison of A vs B, visual explanations of complex systems.

**Skip when:**

- User wants a chat-only answer ("explain it briefly", "tell me about", "summarize")
- A concept page already exists and is current — just open the browser to it, no drafting
- User wants a file edited, read, or summarized (use Edit/Read, not this skill)

## The 7-Step Workflow

Every invocation runs through the same sequence:

1. **Slug** the topic → e.g. "how cutting trees solves problems" becomes `how-cutting-trees-solves-problems`. Slug rule: lowercase, dashes for spaces, drop leading articles ("the", "a"), drop punctuation.
2. **Check** `content/<slug>.yaml` — if present, skip to step 5
3. **Draft YAML** using the 8 block types from the explainer spec (heading, text, image, code, callout, comparison, list, quote)
4. **Draft SVGs** for every image block → save to `images/<descriptive-name>.svg`
5. **Validate** with `.venv/Scripts/python.exe -m scripts.explainer validate content/<slug>.yaml` — fix any errors before proceeding
6. **Start server** (or reuse if already running on 9876-9880) — auto-opens browser to `/concept/<slug>`. Pass the slug as a positional arg: `python -m explainer serve <slug>`. Read the background task's stdout for the actual port the server bound to (the log line shows `Uvicorn running on http://127.0.0.1:<port>` — use that port in the URL you report, not the default 9876).
7. **Report URL** and remind user: "say 'stop the server' when done"

Steps 1-5 happen in Claude. Steps 6-7 happen in the user's environment.

## YAML Authoring Rules

Use the 8 block types from `.claude/docs/superpowers/specs/2026-06-26-explainer-design.md` (Block schema section). **Don't invent new block types** — the renderer rejects them with `Block #N has unknown type "T"`.

Key reminders:

- `image.src` — if it starts with `http(s)://`, use as URL. Otherwise resolves to `images/<src>` (don't include `images/` prefix in YAML).
- Inline markdown in `text` blocks: `**bold**`, `*italic*`, `` `code` ``, `[links](url)`. **No headings, lists, or block elements inside `text`** — those are separate blocks.
- `comparison.columns[].items` must be strings (validated by schema). Wrap numbers in quotes: `items: ['1']` not `items: [1]`.
- Callout `style` is one of: `tip`, `warning`, `danger`, `info`. Mispelled styles fail validation.
- Always run `explainer validate` before serving — broken YAML shows an ugly error in the browser.

## SVG Authoring Rules

For every image block, hand-draft an SVG (no external CDN dependencies — the server can't reach the internet reliably).

Conventions:

- **viewBox** sized to content (e.g. `viewBox="0 0 900 560"`). Standard widths: 600-1000.
- **font-family** always: `-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- **Simple shapes only**: `<rect>`, `<polygon>`, `<circle>`, `<text>`, `<line>`, `<ellipse>`. No filters, gradients, or external refs.
- **Color palette**:
  - Greens (positive/healthy): `#16a34a`, `#15803d`, `#d1fae5`, `#86efac`
  - Reds (negative/problem): `#ef4444`, `#dc2626`, `#fee2e2`, `#991b1b`
  - Neutrals: `#374151` (text), `#9ca3af` (muted), `#fafbfc` (bg), `#fff` (card)
- **Save to** `images/<descriptive-name>.svg` — kebab-case, descriptive (e.g. `cutting-trees-tradeoffs.svg`, not `diagram1.svg`).
- **Reference from YAML** with bare filename: `src: cutting-trees-tradeoffs.svg` (server prepends `images/`).

Minimal working example:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">
  <rect width="600" height="200" fill="#fafbfc"/>
  <text x="300" y="100" text-anchor="middle" font-size="18" font-weight="700" fill="#1a1a1a">My Diagram Title</text>
</svg>
```

## Server Commands

All commands run from the main repo root (`D:\GitHub\claude-kit\`) using the project-local venv. **Never use global Python. Never install globally.**

```bash
# Validate YAML (always before serving)
cd /d/GitHub/claude-kit && .venv/Scripts/python.exe -m scripts.explainer validate .claude/scripts/scripts/explainer/content/<slug>.yaml

# Start server in background (auto-opens browser to /concept/<slug> if slug given, else index)
cd /d/GitHub/claude-kit && set PYTHONPATH=.claude/scripts && .venv/Scripts/python.exe -m scripts.explainer serve [<concept-slug>]

# Detect if server is already running (Windows)
netstat -an | findstr /R ":987[6-9] :9880"
```

Port fallback chain: server tries 9876 first, then 9877, 9878, 9879, 9880. **Do not use 3000, 5173, 8000, 8080** — those collide with common dev tools (React, Vite, Django, Tomcat).

## Reporting Back

After invocation, tell the user:

1. **The URL**: `http://localhost:<port>/concept/<slug>`
2. **That the server is running** in the background (Claude stops it on request)
3. **How to stop**: "Say 'stop the server' when done — I'll kill the background task"

**If all ports are in use:**

```
All ports 9876-9880 are in use. Free one or kill the process holding it:
  netstat -ano | findstr :9876
  taskkill /PID <pid> /F
```

**If validation fails:** show the schema error, fix the YAML, re-validate. Do NOT start the server with broken YAML.

**If `content/<slug>.yaml` already exists** and user asked for a refresh: ask before overwriting. Default to reuse without changes.

## Common Mistakes

| Mistake | Fix |
|---|---|
| Inventing a 9th block type | Reuse the 8 from the explainer spec — renderer rejects unknown types with 500 |
| Putting `images/foo.svg` in YAML `src` | Just `foo.svg` — server resolves against `images/` automatically |
| Using port 3000 / 5173 / 8000 / 8080 | Use 9876-9880 only — those are common dev ports to avoid |
| Drafting YAML without validating | Always run `explainer validate` first — surfaces schema errors before browser opens |
| Starting a new server when one is running | Check ports via `netstat` first; reuse existing |
| Telling user to run the server | Claude runs it in background — user never types the command |
| Forgetting to mention "stop the server" | Always include at the end of report-back |
| Loading external image URLs | Local SVGs only — server can't reliably reach the internet |
| Saving SVGs without `<?xml ...?>` declaration | Always include the XML prolog — some renderers reject without it |
| Using inline math, code blocks, or lists inside `text` | Use dedicated blocks (`code`, `list`) instead — text is for prose only |

## Red Flags — STOP

- About to invent a 9th block type → STOP, check `.claude/docs/superpowers/specs/2026-06-26-explainer-design.md`
- About to skip the validate step → STOP, broken YAML shows ugly error in browser
- About to ask user to run the server → STOP, Claude runs it in background
- About to start a fresh server without checking ports → STOP, may collide
- About to use port 3000 / 5173 / 8000 / 8080 → STOP, those are dev defaults
- About to fetch an external image URL → STOP, hand-draft an SVG instead
- About to overwrite existing YAML without asking → STOP, confirm refresh first
