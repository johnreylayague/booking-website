---
description: Stage and commit all changes automatically with generated message
argument-hint: '[optional message]'
---

## /commit

1. Stage all changes: `git add .`
2. Generate commit message (auto-detect from files) or use provided message
3. Commit: `git commit -m "[message]"`
4. Done

**Flags:**

- (none) — auto-generate from file changes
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
