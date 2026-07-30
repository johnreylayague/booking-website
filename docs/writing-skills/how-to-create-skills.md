Based on Anthropic's **official Claude Code documentation**, here are the practices they recommend for creating **high-quality Claude CLI Skills**, along with what experienced users have learned.

## 1. A skill should solve **one repeatable workflow**

This is the single biggest recommendation.

Good:

* API review
* React component generation
* Database migration planning
* Security audit
* Writing release notes

Bad:

* "Expert software engineer"
* "Do everything"
* "General coding assistant"

Anthropic explicitly recommends creating **multiple focused skills instead of one giant skill**. ([Claude][1])

---

## 2. The description is the most important part

Claude first loads only metadata.

It decides whether to load the skill almost entirely from the **description**.

Example:

```yaml
---
description: Review TypeScript pull requests for performance, security, maintainability, and missing tests. Use when reviewing code before merge or when the user asks for feedback.
---
```

Good descriptions include

* when to use it
* keywords users might say
* what problem it solves

Avoid vague descriptions like

```yaml
description: Helps with programming
```

Anthropic specifically notes that descriptions determine automatic activation. ([Claude][2])

---

## 3. Give Claude a workflow, not a personality

Bad

```
You are a senior developer with 30 years experience.

Always write amazing code.
```

Claude already knows programming.

Instead write

```
Step 1
Inspect changed files.

Step 2
Identify architectural issues.

Step 3
Check for security problems.

Step 4
Suggest improvements ordered by impact.

Step 5
Produce an executive summary.
```

Many experienced Claude Code users point out that skills should fix recurring workflow gaps rather than restate Claude's expertise. ([reddit.com][3])

---

## 4. Use checklists

Instead of paragraphs:

```
When reviewing code consider everything...
```

Use:

```markdown
## Review Checklist

- Security
- Performance
- Accessibility
- Error handling
- Logging
- Tests
- Documentation
- Maintainability
```

Claude follows structured instructions much more consistently.

---

## 5. Include examples

Anthropic recommends adding examples whenever helpful.

Example

```
Input:
Review authentication module

Output:
Summary
Critical issues
Medium issues
Suggestions
```

Examples reduce ambiguity. ([Claude][1])

---

## 6. Keep reference material outside SKILL.md

Instead of

```
SKILL.md
2000 lines
```

Do

```
my-skill/

SKILL.md

references/
    api-style-guide.md

templates/
    report.md

scripts/
```

Claude only loads supporting files when needed, keeping context efficient. ([Claude][2])

---

## 7. Use scripts for dynamic context

Claude Code supports executing commands from a skill.

Example:

```markdown
!`git diff HEAD`
```

or

```markdown
!`python scripts/generate_context.py`
```

This allows the skill to inject current Git state, project metadata, or other dynamic information before following the workflow. ([Claude][4])

---

## 8. Test and refine

Anthropic's recommended process:

1. Write the skill.
2. Test prompts that should trigger it.
3. Confirm Claude actually loads it.
4. Adjust the description if it doesn't activate correctly.
5. Iterate.

They also provide a validator:

```bash
skills-ref validate ./my-skill
```

to catch packaging and structure issues. ([Claude][1])

---

# Recommended structure

```
my-skill/

SKILL.md
scripts/
references/
templates/
assets/
```

Minimum:

```
my-skill/
    SKILL.md
```

([Claude][1])

---

# A good SKILL.md layout

```markdown
---
name: api-review
description: Review REST APIs for consistency, security, validation, error handling, and OpenAPI compliance. Use whenever reviewing or designing APIs.
---

# Purpose

Explain what this skill accomplishes.

# Workflow

1. Gather context.
2. Analyze implementation.
3. Review against checklist.
4. Report findings.
5. Recommend improvements.

# Checklist

- Authentication
- Validation
- Error responses
- Pagination
- Rate limiting
- Documentation

# Output Format

Summary

Critical Issues

Recommendations

Examples
```

---

## Common mistakes

* Making one giant "super skill"
* Writing role-playing prompts ("You are an expert...")
* Omitting a clear description
* Embedding huge documentation in `SKILL.md`
* Not providing an expected output format
* Not testing whether the skill is automatically invoked

---

### A practical pattern for development teams

For software projects, many experienced Claude Code users end up with a collection of small, composable skills rather than one monolithic skill. For example:

* `architecture-review`
* `implement-plan`
* `code-review`
* `debug-production`
* `database-migration`
* `security-audit`
* `write-tests`
* `performance-optimization`
* `release-notes`

Claude can automatically select one or more relevant skills for a task, which is generally more effective than maintaining a single, all-purpose development skill. This composable approach is also what Anthropic recommends in its documentation. ([Claude][1])

[1]: https://claude.com/docs/skills/how-to?utm_source=chatgpt.com "Creating custom skills - Claude.ai Documentation"
[2]: https://claude.com/docs/skills/overview?utm_source=chatgpt.com "Skills overview - Claude.ai Documentation"
[3]: https://www.reddit.com/r/ClaudeAI/comments/1uhed8x/why_are_all_the_claude_code_skill_files_i_see/?utm_source=chatgpt.com "Why are all the Claude Code skill files I see online completely pointless?"
[4]: https://code.claude.com/docs/en/slash-commands?utm_source=chatgpt.com "Extend Claude with skills - Claude Code Docs"
