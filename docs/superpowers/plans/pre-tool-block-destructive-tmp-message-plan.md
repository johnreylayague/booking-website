# Update pre-tool-block-destructive hook to suggest rename + tmp move

## Objective

Update the `PreToolUse` hook at `.claude/hooks/pre-tool-block-destructive.ps1` so that its deny output for `rm` and `Remove-Item` instructs the caller to **rename the file (with a timestamp) and move it to the project's `./tmp` folder** instead of just blocking with a generic "use git revert" message.

The hook's blocking behavior stays the same — only the reason text in `hookSpecificOutput.permissionDecisionReason` changes.

## Current Behavior

When Claude (or a user) attempts an `rm` or `Remove-Item` command, the hook emits a deny JSON whose `permissionDecisionReason` reads:

- `rm` (broad pattern): `'Any file removal via rm is blocked. Use git revert, move files to a backup folder, or empty the file with > instead of deleting.'`
- `Remove-Item` (broad pattern): `'Any file removal via Remove-Item is blocked. Use git revert or move files to a backup folder.'`

Evidence: `.claude/hooks/pre-tool-block-destructive.ps1:33-45`

The other patterns (git reset --hard, force push, prisma migrate reset, etc.) keep their existing reasons — only the file-removal deny text is in scope.

## Approach

Replace the two Reason strings with a single canonical instruction: "Rename the file with a timestamp and move it to the `./tmp` folder." This matches the project's existing `tmp/` convention at the repo root (currently holds `tmp/test.tsx`, and `tmp/` is in `.gitignore` so renames won't pollute git).

The new message tells the caller:
- what to do (rename the target file)
- how to disambiguate collisions (add a timestamp)
- where to put it (the project-root `./tmp` folder)

Other destructive-command patterns (`git reset --hard`, `git push --force`, `prisma migrate reset`, `docker volume rm`, etc.) are intentionally **not** changed — only file-removal commands get this softer "rename to tmp" guidance because that's the only category where a "rename + move" is a faithful substitute for deletion. Resetting git, force-pushing, or dropping a database still have no safe in-place alternative, so they keep their hard "confirm with the user" reasons.

## Affected Files

| File | Change |
| ---- | ------ |
| `.claude/hooks/pre-tool-block-destructive.ps1` | Update two `Reason` string entries in `$blockedPatterns` (rm + Remove-Item). All other code paths untouched. |

## Code Changes

```ps1
# before — pre-tool-block-destructive.ps1:33-45
$blockedPatterns = @(
    @{
        Pattern = '^\s*rm\s+'
        Reason  = 'Any file removal via rm is blocked. Use git revert, move files to a backup folder, or empty the file with > instead of deleting.'
    },
    @{
        Pattern = '^\s*Remove-Item\b'
        Reason  = 'Any file removal via Remove-Item is blocked. Use git revert or move files to a backup folder.'
    },
    # ... unchanged entries below ...

# after
$blockedPatterns = @(
    @{
        Pattern = '^\s*rm\s+'
        Reason  = 'File removal via rm is blocked. Instead of deleting, rename the file (add a timestamp, e.g. name.<yyyyMMdd-HHmmss>.bak) and move it to the ./tmp folder at the project root, then re-run your command.'
    },
    @{
        Pattern = '^\s*Remove-Item\b'
        Reason  = 'File removal via Remove-Item is blocked. Instead of deleting, rename the file (add a timestamp, e.g. name.<yyyyMMdd-HHmmss>.bak) and move it to the ./tmp folder at the project root, then re-run your command.'
    },
    # ... unchanged entries below ...
```

Two `<-- changed` lines only; surrounding `$blockedPatterns = @(...)` array structure, ordering, and the rest of the script remain identical.

## Steps

- [x] 1. Edit `.claude/hooks/pre-tool-block-destructive.ps1` lines 39 and 44 — replace the two `Reason =` strings shown above.
- [x] 2. PowerShell parse-check: `powershell.exe -NoProfile -Command "[ScriptBlock]::Create((Get-Content -Raw .claude/hooks/pre-tool-block-destructive.ps1))"` to confirm no syntax errors.
- [x] 3. Smoke-test the hook with a synthetic `rm` payload to confirm the deny JSON still has `permissionDecision = "deny"` and the new reason text appears in `permissionDecisionReason`.

## Deviations

- Verification cleanup: the `Remove-Item` cleanup of the temp JSON fixtures was blocked by the very hook we just updated (correctly — that proves the new message fires). Renamed the fixtures in place to `verify-*.kept-<timestamp>.json` per the new hook's own instruction, keeping them under `./tmp/` (already git-ignored). No deviation from the approved approach; just demonstrates the new deny message is live.

## Risks

- **Low.** Only message text changes; the deny behavior is identical. The hook still blocks every `rm`/`Remove-Item` invocation exactly as before.
- The reason text now mentions `./tmp` specifically. `tmp/` is git-ignored (confirmed via `git check-ignore tmp/` → `tmp/`), so renamed files won't be staged accidentally. The hook itself does not perform the move — it only tells the caller to. The caller is expected to use Claude's `Bash` tool with a `mv` (or equivalent) and re-run the original command, which the hook will then deny again — but by then the file is in `./tmp` and the original `rm` no longer applies.
- All non-removal patterns (git reset, force push, prisma reset, docker volume rm, etc.) keep their existing hard-block reasons. No behavior change for those.

## Verification Strategy

1. **Syntax check** — `powershell.exe -NoProfile -Command "[ScriptBlock]::Create((Get-Content -Raw '.claude/hooks/pre-tool-block-destructive.ps1'))"` exits 0.
2. **Deny behavior preserved** — feed the hook a synthetic PreToolUse payload whose `tool_input.command` starts with `rm some-file.txt`; assert the returned JSON contains `"permissionDecision":"deny"` and the new reason text mentioning `./tmp` and `timestamp`.
3. **Allow behavior preserved** — feed the hook a benign command like `ls`; assert it exits 0 with no JSON.
4. **Other patterns untouched** — feed the hook a `git reset --hard` payload; assert the existing `git reset --hard` reason (not the new `rm` reason) appears.

## Deviations

(empty until implementation begins)