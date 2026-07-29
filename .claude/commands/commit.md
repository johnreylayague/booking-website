---
description: Stage and commit all changes (including untracked) immediately
argument-hint: '[optional message]'
---

## /commit

1. Stage all changes: `git add .`
2. Commit: `git commit -m "[message]"`
3. Done

**Flags:**

- `--amend` — add to last commit
- `--push` — commit + push to origin

**Message Format (conventional commits):**

- `feat:` new features
- `fix:` bug fixes
- `refactor:` restructure
- `style:` formatting
- `docs:` documentation
- `test:` test updates

**Example:** Changed 3 files → `feat: update shadcn, fix db queries`

No prompts. Just commits.
