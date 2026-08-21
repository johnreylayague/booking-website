# stop-auto-commit.ps1
# Stop hook: when Claude stops, commit any pending changes (modified or
# untracked) with a generic chore message.
#
# Design choice:
#   * Detection is silent when there is nothing to commit (most turns).
#   * On a worktree, $PSScriptRoot is .claude/hooks/, so ..\.. resolves to
#     the worktree root. We then use `git -C <root> ...` so the hook
#     targets the correct repository regardless of CWD.
#   * Co-authored-by trailer is added per project attribution rules.
#   * We never push — commit only. Push remains a manual step.
#   * This script never blocks. A failed git command prints to stderr and
#     exits 0 so the session can stop cleanly even if git is wedged.

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# 1. Resolve the worktree root from this script's location.
$scriptDir = $PSScriptRoot
if ([string]::IsNullOrEmpty($scriptDir)) {
    # PowerShell 5.1 fallback when running via -File from certain contexts.
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
}
$worktreeRoot = (Resolve-Path (Join-Path $scriptDir '..\..')).Path

# 2. Confirm we're inside a git repo.
$gitRoot = & git -C $worktreeRoot rev-parse --show-toplevel 2>&1
if ($LASTEXITCODE -ne 0) { exit 0 }
$gitRoot = $gitRoot.Trim()

# 3. Check for any pending changes (modified, staged, or untracked).
$status = & git -C $gitRoot status --porcelain 2>&1
if ($LASTEXITCODE -ne 0) { exit 0 }
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

# 4. Stage and commit. We pass `-c core.autocrlf=false` per-command to
#    suppress the LF/CRLF warning that PowerShell 5.1 surfaces as a
#    non-zero $LASTEXITCODE even on successful operations. Without this
#    override, the warning gets wrapped as a NativeCommandError and the
#    script would think the add/commit failed.
$LASTEXITCODE = 0
& git -C $gitRoot -c core.autocrlf=false add -A 1>$null 2>&1
if ($LASTEXITCODE -ne 0) {
    [Console]::Error.WriteLine("[auto-commit] git add failed (exit $LASTEXITCODE)")
    exit 0
}

$message = "chore: auto-commit pending changes`n`nCo-Authored-By: Claude <noreply@anthropic.com>"
$LASTEXITCODE = 0
& git -C $gitRoot -c core.autocrlf=false commit -m $message 1>$null 2>&1
if ($LASTEXITCODE -ne 0) {
    [Console]::Error.WriteLine("[auto-commit] git commit failed (exit $LASTEXITCODE)")
    exit 0
}

exit 0
