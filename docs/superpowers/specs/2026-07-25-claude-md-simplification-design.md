# CLAUDE.md Simplification Design

**Goal:** Simplify CLAUDE.md by removing redundant content that now lives in `docs/workflow/`, replacing with a mapping table.

**Architecture:** Replace expanded detail sections (tech stack, architecture, folder structure, form patterns, backend conventions) with a single "Source of Truth: docs/workflow/" section containing a mapping table. Keep only rules that are frequently needed mid-task without referencing docs.

**Tech Stack:** N/A (documentation only)

---

## Sections to Keep (directly in CLAUDE.md)

| Section | Why |
|---------|-----|
| Project Root | Essential for knowing the working directory |
| Dev Commands | Frequently needed, no reason to look up |
| Security Flag Rules | Must be visible without hunting docs |
| Version Control | Frequently referenced mid-task |
| Undo Rules | Safety-critical, must be visible |
| File Operations | Boundary rules, must be visible |
| Docs Conventions | Controls how new docs are created |
| Skills Routing | Skill selection matrix |
| Verification Rules | Anti-hallucination rules, always needed |
| Flow Breakdown | Explains how to present feature flows |

## Sections to Replace with Mapping Table

| Old Section | New Location |
|-------------|--------------|
| Tech Stack | `docs/workflow/01-architecture.md` |
| Architecture (Route Structure) | `docs/workflow/01-architecture.md` |
| Data Layer (`lib/`) | `docs/workflow/01-architecture.md` |
| Database Schema | `docs/workflow/01-architecture.md` |
| Components | `docs/workflow/01-architecture.md` |
| Custom Hooks | `docs/workflow/01-architecture.md` |
| Installation Rules | Absorbed into "Dev Commands" + general rules |
| General Principles | Vague, not actionable — remove |
| Code Quality | Obvious to competent devs — remove |
| Form Conventions | `docs/workflow/03-developer-guide.md` |
| Server Action Pattern | `docs/workflow/03-developer-guide.md` |
| Zod Schema Pattern | `docs/workflow/03-developer-guide.md` |
| Naming Conventions | `docs/workflow/03-developer-guide.md` |
| Frontend Conventions | `docs/workflow/05-frontend-conventions.md` |
| Backend Conventions | `docs/workflow/06-backend-conventions.md` |

## Docs Folder Structure Table (keep, trimmed)

Remove `docs/prompt/` since it was removed from actual docs. Keep all other folders.

## Target Line Count

- Current: ~255 lines
- Target: ~100 lines
- Reduction: ~155 lines (~60%)

## Content to Write

### New "Source of Truth: docs/workflow/" Section

Replace all expanded architecture/tech/convention sections with:

```
## Source of Truth: docs/workflow/

Detailed conventions live in `docs/workflow/`. Use this map:

| Topic | See |
|-------|-----|
| Tech stack, architecture, folder structure | `docs/workflow/01-architecture.md` |
| Form patterns, server actions, schemas, naming | `docs/workflow/03-developer-guide.md` |
| Design tokens, visual language | `docs/workflow/04-design-system.md` |
| Frontend UI patterns, accessibility | `docs/workflow/05-frontend-conventions.md` |
| Backend: server actions, Prisma, error handling | `docs/workflow/06-backend-conventions.md` |
| Security rules | `docs/workflow/07-security.md` |
| All docs index | `docs/workflow/09-index.md` |
```

---

## Removed Content

### Removed: "Installation Rules"
- "Always isolate" — implied by file operations rules
- "Never global" — obvious
- "Notify on global attempt" — obvious

### Removed: "General Principles"
- "Concise solutions" — vague
- "Watch for over-engineering" — subjective
- "Watch for style drift" — subjective
- "Watch for obvious bugs" — obvious
- "No emojis in comments" — stylistic
- "Activity log convention" — session-specific, not project-wide
- "Major changes need approval" — implied by "Always ask before committing"
- "Review before refactor" — obvious
- "Markdown naming" — stylistic
- "One-line comments" — stylistic
- "Step-block format" — stylistic
- "Conditional rules" — single rule is enough

### Removed: "Code Quality"
- All are obvious to competent developers

### Removed: "AI Restrictions"
- Combined into Security Flag Rules section

### Removed: MCP Tools detailed explanations
- Replaced with brief "use when relevant" — the table is self-explanatory
- Removed "shadcn/ui MCP", "MiniMax AI MCP", "Agent Patterns" subsections
- Removed "When to use Next.js MCP tools"

### Removed: "Agent Patterns"
- Keep only the table reference, remove pattern descriptions
