---
description: Stage and commit all changes (including untracked), then push immediately
argument-hint: '[optional message]'
---

## /commit-push

1. Stage all changes: `git add .`
2. Commit: `git commit -m "[message]"`
3. Push: `git push`
4. Done

**Flags:**

- `--amend` — amend last commit instead of creating new one (then push)

**Message Format (conventional commits):**

- `feat:` new features
- `fix:` bug fixes
- `refactor:` restructure
- `style:` formatting
- `docs:` documentation
- `test:` test updates

**Example:** Changed 3 files → `feat: update shadcn, fix db queries`

No prompts. Just commits and pushes.
