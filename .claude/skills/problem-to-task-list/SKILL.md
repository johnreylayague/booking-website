---
name: problem-to-task-list
description: Use when the user shares a bug, issue, feature request, or refactoring task and needs a structured 7-step task list to solve it.
---

# Problem to Task List

## Overview

Transform a user's problem statement into a structured 7-step task list for systematic problem-solving. This skill applies the Engineering Workflow phases to any given task.

## When to Use

**Use when user:**
- Reports a bug or unexpected behavior
- Requests a new feature
- Asks to refactor or simplify code
- Shares an issue with code or architecture
- Wants to understand or fix something

**Do NOT use when:**
- User explicitly asks to just "fix it" without process
- The task is purely read-only/research
- User has already provided a complete task list

## Core Pattern

When user shares a problem:

```
1. ACKNOWLEDGE — State what you understand the problem to be
2. ASK — Confirm scope and any ambiguity
3. GENERATE — Create the 7-step task list
```

## The 7-Step Task List

```
Task 1: Understand the Problem
- Reproduce the issue
- Gather errors and context

Task 2: Define the Goal
- State what "fixed" looks like

Task 3: Explore the Codebase
- Understand the existing flow
- Identify all relevant files and affected callers
- Cross-check code against `docs/notes/code-format.md` rules — note any violations to avoid

Task 4: Plan the Solution
- Decide the approach
- Consider alternatives if needed
- Ensure planned solution complies with `docs/notes/code-format.md` rules

Task 5: Implement the Solution
- Apply the changes
- Follow `docs/notes/code-format.md` rules during implementation — never violate existing format conventions

Task 6: Verify the Fix
- Confirm the original problem is solved
- Show proof (logs, output, screenshots, tests)
- If a user-facing bug or feature: write or update a Playwright test to capture the fix
  - See playwright-e2e skill for test helpers, selectors, and run commands
  - Run: `npx playwright test tests/<file>.spec.ts`
  - If test fails: debug using playwright-e2e Step 6 (investigate root cause, check selectors, check docs)

Task 7: Validate the Project
- Check affected callers
- Run lint
- Run type check
- Run tests (including newly added Playwright tests)
- Check MCP / Next.js errors
- Review for regressions
- If application behavior changed: update relevant docs in `docs/testing/pages/` and `WORKFLOWS.md`

Task 8: Code Format Compliance
- Confirm all `docs/notes/code-format.md` rules were followed throughout

Task 9: Commit
- Stage all changed files: `git add .`
- Commit with conventional commit message: `git commit -m "[type]: [description]"`
- If needed, push: `git push`
```

## Task List Template Output

For each of the 7 steps, create a task using `TaskCreate` with these fields:
- **subject**: Brief imperative title (e.g., "Understand booking-panel wrapper issue")
- **description**: Detailed description of what this step involves
- **activeForm**: Present continuous form for the step

Then display the full task list as a markdown summary for the user.

### Task Creation Example

```
Task 1: Understand the Problem
  └── subject: "Understand the problem"
      description: "Reproduce the issue, gather errors and context"
      activeForm: "Understanding the problem"

Task 2: Define the Goal
  └── subject: "Define success criteria"
      description: "State what 'fixed' looks like"
      activeForm: "Defining success criteria"
... (repeat for all 7 steps)
```

### Markdown Summary Output

After creating tasks, display the full task list as markdown:

```markdown
## [Task Title]

### Task 1: Understand the Problem
- [ ] **Current behavior:** [What happens now with file:line evidence]
- [ ] **Expected behavior:** [What should happen]
- [ ] **Scope:** [What's in/out]

### Task 2: Define the Goal
- [ ] **Success criteria:** [What "fixed" looks like]
- [ ] **Boundaries:** [What's NOT changing]

### Task 3: Explore the Codebase
- [ ] [File/pattern to investigate]
- [ ] [Related modules]
- [ ] [Existing patterns to follow]
- [ ] Check `docs/notes/code-format.md` — note all applicable rules to follow

### Task 4: Plan the Solution
- [ ] **Approach:** [Chosen solution and why]
- [ ] **Alternatives considered:** [Other options and why rejected]
- [ ] **Affected files:** [List with change reason]
- [ ] Confirm solution follows `docs/notes/code-format.md` rules

### Task 5: Implement the Solution
- [ ] Follow `docs/notes/code-format.md` rules during implementation
- [ ] [Atomic change 1]
- [ ] [Atomic change 2]

### Task 6: Verify the Fix
- [ ] [Verification step 1]
- [ ] [Verification step 2]

### Task 7: Validate the Project
- [ ] `npm run lint`
- [ ] Type check
- [ ] MCP / Next.js error check
- [ ] [Regression check]
- [ ] Commit all changed files

### Task 8: Code Format Compliance
- [ ] Confirm all `docs/notes/code-format.md` rules were followed throughout

### Task 9: Commit
- [ ] Stage all changed files: `git add .`
- [ ] Commit with conventional commit message: `git commit -m "[type]: [description]"`
- [ ] If needed, push: `git push`
```

## Quick Reference

| Phase | Goal | Exit Criteria |
|-------|------|---------------|
| 1. Understand | Reproduce, gather context | Clear problem statement |
| 2. Define | Success criteria | Measurable goal |
| 3. Explore | Find relevant files | Map of affected code |
| 4. Plan | Approach + alternatives | Approved plan |
| 5. Implement | Execute plan | Code written |
| 6. Verify | Prove it works | Evidence shown |
| 7. Validate | No regressions | Clean checks |

## Common Mistakes

1. **Skipping Task 1-3** — Jumping straight to code without understanding
2. **Unclear problem statement** — Not gathering evidence before planning
3. **No verification** — Assuming the fix works without proof
4. **Skipping validation** — Missing regressions in other areas

## Red Flags — STOP

- User says "just fix it quickly" — Apply full process anyway
- Problem seems "obvious" — Still follow the steps
- Fix looks "simple" — Verify thoroughly anyway
