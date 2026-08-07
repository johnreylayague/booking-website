<#
.SYNOPSIS
    Creates a new git worktree for the current branch, copies gitignored dev files,
    and runs npm install + prisma generate.

.DESCRIPTION
    Derives the branch name from the current HEAD. Copies .env and .mcp.json from
    the main checkout. Runs npm install + prisma generate in the new worktree.

.EXAMPLE
    pwsh -File .claude/scripts/setup-worktree.ps1
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory, HelpMessage = "Name of the branch to create a worktree for")]
    [string]$BranchName
)

$ErrorActionPreference = "Stop"

# --- 1. Resolve paths via git (works from main checkout OR any worktree) ----
# - RepoRoot: main checkout (source of .env / .mcp.json)
# - WorktreeRoot: current working tree's .claude folder (auto-detected)
#   Running from main checkout? .claude/.  Running from a worktree? <worktree>/.claude/.
$ScriptRoot    = $PSScriptRoot
$RepoRoot      = (git rev-parse --git-common-dir) | Split-Path -Parent
$WorktreeRoot  = Join-Path (git rev-parse --show-toplevel) '.claude/worktrees'
# NOTE: do NOT `Set-Location $RepoRoot` here — the script is normally invoked
# from inside a worktree, and `git worktree add -b` (without an explicit source)
# uses the current branch's HEAD. If we cd to the main checkout first, the new
# branch forks from main instead of the current branch.

# --- 2. Safety: worktree root MUST be gitignored ----------------------------
# Trailing slash forces git to match the directory pattern (without it, git
# check-ignore on an absolute path can fail to match `.claude/worktrees/`).
git check-ignore -q "$WorktreeRoot/"
if ($LASTEXITCODE -ne 0) {
    throw "Worktree root '$WorktreeRoot' is NOT gitignored. Refusing to create. Add it to .gitignore first."
}

# --- 3. Refuse to clobber ---------------------------------------------------
$WorktreePath = Join-Path $WorktreeRoot $BranchName
if (Test-Path $WorktreePath) {
    throw "Path already exists: $WorktreePath. Pick a different branch name or remove it first."
}

# --- 4. Create worktree (and branch if it doesn't exist) ---------------------
Write-Host "[1/4] Creating worktree at $WorktreePath on branch '$BranchName'..." -ForegroundColor Cyan
git show-ref --verify --quiet "refs/heads/$BranchName"
if ($LASTEXITCODE -ne 0) {
    # Branch doesn't exist — create it with -b flag
    try {
        git worktree add -b $BranchName $WorktreePath 2>&1 | Out-Null
    } catch {
        # PowerShell wraps native stderr as an error — ignore if worktree was actually created
    }
    if ($LASTEXITCODE -ne 0 -and -not (Test-Path $WorktreePath)) { throw "git worktree add -b failed." }
} else {
    # Branch exists — just add worktree
    try {
        git worktree add $WorktreePath $BranchName 2>&1 | Out-Null
    } catch {
        # PowerShell wraps native stderr as an error — ignore if worktree was actually created
    }
    if ($LASTEXITCODE -ne 0 -and -not (Test-Path $WorktreePath)) { throw "git worktree add failed." }
}

Set-Location $WorktreePath

# --- 5. Copy gitignored dev files from main checkout ------------------------
Write-Host "[2/4] Copying .env and .mcp.json from main checkout..." -ForegroundColor Cyan
foreach ($file in @(".env", ".mcp.json")) {
    $src = Join-Path $RepoRoot $file
    if (-not (Test-Path $src)) {
        Write-Warning "Source file missing at main checkout: $src. Skipping."
        continue
    }
    Copy-Item -Path $src -Destination $file -Force
}

# --- 6. Install dependencies -----------------------------------------------
Write-Host "[3/4] Running npm install..." -ForegroundColor Cyan
npm install
if ($LASTEXITCODE -ne 0) { throw "npm install failed." }

# --- 7. Generate Prisma client ---------------------------------------------
Write-Host "[4/4] Running npx prisma generate..." -ForegroundColor Cyan
npx prisma generate
if ($LASTEXITCODE -ne 0) { throw "prisma generate failed." }

Write-Host ""
Write-Host "Worktree ready at $(Get-Location)" -ForegroundColor Green
Write-Host "Branch: $BranchName" -ForegroundColor Green
Write-Host "Next: cd '$WorktreePath' and run 'npm run dev'" -ForegroundColor Green
