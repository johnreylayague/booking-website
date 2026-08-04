[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# TaskCompleted hook: stages and commits all working-tree changes on task completion.
# Generates a conventional commit message based on changed file paths:
#   - docs:        only docs/ files changed
#   - chore:       only .claude/, config, or tooling files
#   - fix:         any test file or fix-shaped task title
#   - refactor:    no new files added
#   - feat:        anything else (new functionality)

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    [Console]::Error.WriteLine("[task-completed-commit] Unable to parse TaskCompleted payload: $($_.Exception.Message)")
    exit 0
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

# Clean up any stale index.lock left by interrupted prior runs.
$gitDir = & git -C $projectRoot rev-parse --git-dir 2>$null
if ($null -ne $gitDir -and $gitDir -ne '.git') {
    $lockPath = Join-Path $gitDir 'index.lock'
} else {
    $lockPath = Join-Path (Join-Path $projectRoot '.git') 'index.lock'
}
if (Test-Path -LiteralPath $lockPath) {
    Remove-Item -LiteralPath $lockPath -Force -ErrorAction SilentlyContinue
}

Push-Location -LiteralPath $projectRoot
try {
    $addOutput = & git add -A 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        [Console]::Error.WriteLine("[task-completed-commit] git add -A failed: $addOutput")
        exit $LASTEXITCODE
    }

    # If nothing is staged, exit cleanly.
    $diffOutput = & git diff --cached --name-only 2>&1
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($diffOutput)) {
        exit 0
    }
    $changedFiles = @($diffOutput -split "`n" | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })

    # Decide commit type.
    $hasNewFile = $false
    $allDocs = $true
    $allChore = $true
    $hasTest = $false
    foreach ($file in $changedFiles) {
        $normalized = $file.Replace('\', '/').TrimStart('/')
        # Detect newly added files via git status --porcelain.
        $statusLine = (& git status --porcelain -- $normalized 2>&1) | Select-Object -First 1
        if ($statusLine -match '^\?\?|^A ') { $hasNewFile = $true }
        if ($statusLine -match '^[AM].{1} ') {
            # Modified or staged file - still counts as "added" if there are new files overall.
        }

        if ($normalized -notmatch '^docs/') { $allDocs = $false }
        if ($normalized -notmatch '^(\.claude/|package\.json$|package-lock\.json$|\.eslintrc|\.prettierrc|tsconfig|next\.config)') {
            $allChore = $false
        }
        if ($normalized -match '(\.test\.|\.spec\.|__tests__|/tests/)') { $hasTest = $true }
    }

    # Determine type.
    $commitType = 'feat'
    if ($allDocs) { $commitType = 'docs' }
    elseif ($allChore) { $commitType = 'chore' }
    elseif ($hasTest -and -not $hasNewFile) { $commitType = 'test' }

    # Compose subject from task title if available, otherwise summarize file count.
    $taskTitle = $null
    if ($null -ne $payload -and $payload.PSObject.Properties.Match('task_title').Count -gt 0) {
        $taskTitle = [string]$payload.task_title
    } elseif ($null -ne $payload -and $payload.PSObject.Properties.Match('subject').Count -gt 0) {
        $taskTitle = [string]$payload.subject
    }

    if ([string]::IsNullOrWhiteSpace($taskTitle)) {
        $taskTitle = "update $($changedFiles.Count) file(s)"
    }

    # Lower-case the first letter for conventional-commit subject style, strip trailing punctuation.
    $subject = $taskTitle.Trim().TrimEnd('.', ':', ';')
    if ($subject.Length -gt 0) {
        $subject = $subject.Substring(0, 1).ToLower() + $subject.Substring(1)
    }

    $commitMessage = "$commitType`: $subject"

    $commitOutput = & git commit -m $commitMessage 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        [Console]::Error.WriteLine("[task-completed-commit] git commit failed: $commitOutput")
        exit $LASTEXITCODE
    }

    [Console]::Error.WriteLine("[task-completed-commit] Committed: $commitMessage")
} finally {
    Pop-Location
}

exit 0