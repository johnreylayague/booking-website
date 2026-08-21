# Stop hook: auto-commit any pending changes
$ErrorActionPreference = 'SilentlyContinue'

# Locate the repo root (handles worktrees where .claude/ is shared)
$repoRoot = git rev-parse --show-toplevel 2>$null
if ([string]::IsNullOrEmpty($repoRoot)) {
    exit 0
}
Set-Location $repoRoot

# Bail out if git identity is missing (otherwise commit fails)
$userName = git config user.name 2>$null
$userEmail = git config user.email 2>$null
if ([string]::IsNullOrEmpty($userName) -or [string]::IsNullOrEmpty($userEmail)) {
    exit 0
}

# No changes -> nothing to commit
$status = git status --porcelain 2>$null
if ([string]::IsNullOrWhiteSpace($status)) {
    exit 0
}

# Stage and commit
git add -A 2>$null
if ($LASTEXITCODE -ne 0) {
    exit 0
}

$message = "chore: auto-commit pending changes"
git commit -m $message 2>$null
exit 0