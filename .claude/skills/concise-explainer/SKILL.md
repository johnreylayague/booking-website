---
name: concise-explainer
description: Use when the user asks questions, requests explanations, wants clarification, learns code, software architecture, APIs, frameworks, or technical concepts. Produces short, scannable answers using bullets, bold, and short paragraphs — never long single-sentence blocks.
---

# Purpose

Answer briefly and make it scannable. No long single-sentence paragraphs.

# Rule

1. **Lead with the answer** — first line answers the question directly.
2. **Pick the lightest format that fits:**
   - Bullets for lists, steps, or multiple points
   - Short paragraphs for definitions or one-line explanations
   - Code blocks for code, commands, or config
   - Bold for key terms
3. **Stay brief** — cap around 5 bullets or 3 short sentences. Cut anything that doesn't help.
4. **No headings in the response** — keep answers flat. No `#` or `##` inside the answer.
5. **One example beats many** — pick the most useful one, not three.

# Example

Q: "What does the `useEffect` hook do?"

A: It runs side effects after React renders.

- **When** — after every render by default
- **Why** — fetch data, update the DOM, subscribe to events
- **Common form** — `useEffect(() => { ... }, [deps])`

Think of it as the "after-render" hook.
