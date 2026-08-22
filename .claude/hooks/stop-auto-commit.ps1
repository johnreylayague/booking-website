# .claude/hooks/stop-auto-commit.ps1
#
# Stop hook: when there are pending git changes, inject a prompt into
# Claude's context asking it to stage and commit them. The next user turn
# will trigger Claude to act on the prompt and produce the commit message
# itself — no external API key, no fallback.

$repoRoot = (& git rev-parse --show-toplevel 2>$null)
if (-not $repoRoot) { exit 0 }

$status = (& git -C $repoRoot status --porcelain 2>$null) -join ''
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

# Snapshot the changes for Claude to act on
$files = (& git -C $repoRoot status --porcelain 2>$null) | Where-Object { $_ }
$stat  = (& git -C $repoRoot diff --shortstat 2>$null) -join ''
$statCached = (& git -C $repoRoot diff --cached --shortstat 2>$null) -join ''
$stat = if ($stat) { $stat } else { '(none)' }
$statCached = if ($statCached) { $statCached } else { '(none)' }

$prompt = @"
There are uncommitted git changes in this repo. Stage and commit them now.

Steps:
1. git add -A
2. git commit -m "<Conventional Commits message>"

Message rules:
- Format: type(scope): description  (scope optional, e.g. feat(auth), fix(api))
- type must be one of: feat, fix, docs, style, refactor, test, build, ci, chore, perf
- Subject MUST be 72 chars or fewer, imperative mood, no trailing period
- Use ONLY the diff below to write the message; don't reference prior history

Files (git status --porcelain):
$($files -join "`n")

Diff stats:
  unstaged: $stat
  staged:   $statCached

Inspect the diff with git diff / git diff --cached and write the commit. Do not push.
"@

$response = @{
    continue           = $true
    hookSpecificOutput = @{
        hookEventName     = 'Stop'
        additionalContext = $prompt
    }
}
[Console]::Out.WriteLine(($response | ConvertTo-Json -Depth 5 -Compress))
exit 0
