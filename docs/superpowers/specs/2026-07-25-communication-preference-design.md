# Communication Preference Addition — Design Spec

**Goal:** Add a `## Communication Preference` section to CLAUDE.md.

**Architecture:** Add a new top-level section after `## Project Root` with communication guidelines.

---

## Section Content

```markdown
## Communication Preference

Default to concise explanations.

Before giving detailed information:
- Give the short answer first.
- Summarize the concept in plain English.
- Avoid dumping information.
- Only expand when the user asks for more detail.

When explaining code or architecture:
- Explain what it does.
- Explain why it exists.
- Explain the flow in simple steps.
- Avoid unnecessary theory.
```

## Placement

After `## Project Root`, before `## Dev Commands`.

## Implementation

Single edit to `CLAUDE.md`: insert the new section at the correct position.
