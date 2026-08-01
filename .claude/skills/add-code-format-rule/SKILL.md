---
name: add-code-format-rule
description: >
  Use when the user wants to add a new code format or style rule to the
  project's living convention document. Triggers on phrases like
  "add a code format rule", "new format rule", "add a code style rule",
  "document this style rule", or "add formatting convention".
  Appends a new numbered section to `docs/notes/code-format.md`
  using the established don't/do/why template.
---

# Add Code Format Rule

## Purpose

Append **one** new numbered section to `docs/notes/code-format.md` using the established template. **Append-only** — never edit, renumber, reorder, or remove existing sections. Section numbers must stay stable so readers can link to anchors.

## Trigger phrases

- "add a code format rule"
- "new format rule"
- "add a code style rule"
- "document this style rule"
- "add formatting convention"
- `/add-code-format-rule <description>`

## Workflow

1. **Locate target** — `Read` `docs/notes/code-format.md`. If missing, stop and instruct the user to create the file with the header template first.
2. **Detect next number** — `Grep` pattern `^## \d+\.` on the file. Parse the integers, take `max + 1`. If no matches, next = `1`.
3. **Parse user input** — extract the 7 fields below. Treat everything after the trigger phrase as the rule description.
4. **Handle missing fields** — for any missing **required** field, ask **one consolidated clarifying question** listing all gaps at once. Do not loop field-by-field.
5. **Build the section** — assemble from the section template below, substituting the detected number into `## N.`.
6. **Preview** — print the assembled block in a fenced ` ```markdown ` block and ask for a one-word "go" before writing.
7. **Append** — `Edit` the file to add the new section after the last existing line. Prepend a blank line so the new section is separated from the previous one.
8. **Report** — emit the Output Format below (file path, new heading, line anchor, total section count).

## Required inputs

| Field           | Required? | Default if missing                                                                                            |
| --------------- | --------- | ------------------------------------------------------------------------------------------------------------- |
| Title           | Yes       | — (must ask)                                                                                                  |
| Rule paragraph  | Yes       | — (must ask)                                                                                                  |
| Don't example   | Yes       | — (must ask)                                                                                                  |
| Do example      | Yes       | — (must ask)                                                                                                  |
| Why bullets     | No        | `- **Consistency** — …` / `- **Future-proof** — adding statements before the return doesn't refactor the shape.` |
| Applies to      | No        | `All \`.tsx\` files in \`app/\` and \`components/\`.`                                                          |
| Reference       | No        | Placeholder: `First applied at \`<file>\`:\`<line>\` — confirm or replace.`                                    |

If **any** required field is missing, ask **one** consolidated question that lists all gaps together. Never loop field-by-field.

## Next-number detection

```
Grep(pattern: "^## \\d+\\.", path: "docs/notes/code-format.md", output_mode: "content")
```

- Extract the integer after `## ` and before `.`
- `next = max + 1` (default to `1` if no matches)
- Do **not** backfill gaps — if the file jumps from `## 1.` to `## 3.`, next is `4`
- Only `^## \d+\.` counts — ignore malformed headers

## Section template

Append exactly this shape. It mirrors `docs/notes/code-format.md:9–46`:

```markdown

## {{N}}. {{title}}

### Rule

{{rule_paragraph}}

### ❌ Don't — {{negative_label}}

```{{lang}}
{{dont_code}}
```

### ✅ Do — {{positive_label}}

```{{lang}}
{{do_code}}
```

### Why

{{why_bullets}}

### Applies to

{{applies_to}}

### Reference

{{reference}}
```

**Defaults:**

- `lang` = `tsx` (ask if the example is a different language: `ts`, `prisma`, `json`, etc.)
- `negative_label` / `positive_label` = short noun phrases derived from the rule title (e.g. `implicit return` / `explicit return`)
- Always prepend a blank line so the new section is visually separated from the previous one

## Append-only contract

**Hard rules — never violate:**

- ❌ Never modify existing sections
- ❌ Never renumber existing sections
- ❌ Never reorder sections
- ❌ Never delete a section
- ✅ Only `Edit` to **append** at the end of the file

If the user asks to change an existing section, stop and tell them: *"This skill is append-only. Create a separate rule to edit existing entries, or edit the file directly."*

## Output format

After a successful append, reply with this exact shape:

```
Added code format rule N. <title>
File: docs/notes/code-format.md
Anchor: ## N. <title>  (line <L>)
Sections now: 1, 2, …, N
```

Where `<L>` is read back via `Grep` after the write.

## Examples

### Example 1 — full input

**User:** `/add-code-format-rule always use single quotes for string literals in TypeScript files`

**Agent flow:**

1. Reads `docs/notes/code-format.md` → existing has `## 1.` → next = `2`.
2. Parses: title = `String Literals — Use Single Quotes`, rule = "always use `'…'` for string literals", don't/do = typical single vs double-quote examples, why = consistency, applies-to = all `.ts` / `.tsx`, reference = project-wide convention.
3. Previews the assembled `## 2.` block in a fenced markdown block.
4. User says "go".
5. Appends; reports:
   ```
   Added code format rule 2. String Literals — Use Single Quotes
   File: docs/notes/code-format.md
   Anchor: ## 2. String Literals — Use Single Quotes  (line 48)
   Sections now: 1, 2
   ```

### Example 2 — partial input

**User:** `/add-code-format-rule Async event handlers should always use try/catch`

**Agent flow:**

1. Reads file → next = `2`.
2. Has the title; missing rule paragraph, don't example, do example.
3. Asks **one** consolidated question:

   > *"I have the title. I still need:*
   > *(1) the rule paragraph,*
   > *(2) the ❌ Don't example,*
   > *(3) the ✅ Do example,*
   > *(4) optional: why bullets, applies-to, reference.*
   > *Reply with these, or say `use defaults` for the optional ones."*

4. User replies with the missing fields.
5. Continues normally through preview → append → report.