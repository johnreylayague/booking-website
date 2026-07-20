---
name: explain-concept
description: Use when the user asks to explain, define, or describe a code snippet, syntax, concept, function, class, or term — typically phrases like "explain", "what is", "what does", "how does", "why is", "what's the use of". Produces a short but detailed answer using bullets/tables, not paragraphs.
---

# Explain Concept

When the user asks "what is X", "explain X", "how does X work", "what does this mean", or similar — explain it tightly.

## Rules

- **Lead with the core idea** in one sentence. Then break it down.
- **Use bullets or tables** for parts, never paragraphs.
- **Show structure**, not prose — break code/concept into labeled pieces (table or bullets).
- **Keep it under ~10 lines** unless the concept genuinely needs more.
- **No preamble** ("Sure!", "Let me explain...").
- **No closing** ("Hope that helps!", "Let me know...").
- **No process narration** ("Let me check the file...", "I'll look at...").
- **One concrete example only if needed** to make the concept click — not for every item.
- If the user later asks to go deeper, expand then.

## Format

```
[One-line core answer]

| Part | What it does |
|------|--------------|
| `foo` | ... |
| `bar` | ... |
```

Or for definitions:

```
**[term]** — [one sentence].
- **Purpose:** ...
- **Used in:** ...
- **Key behavior:** ...
```

## Triggers

Apply this skill when the user says:
- "explain", "explain this"
- "what is", "what's"
- "what does ... mean"
- "how does ... work"
- "why ...", "why is ... used"
- "what's the use of"
- "what's the difference"
- "i don't understand"

Do **not** apply for:
- Implementation requests ("add X", "build Y") → use the normal flow.
- Long-form tutorials → user will say "in detail" or "step by step".
- Debugging → use debugging skills.