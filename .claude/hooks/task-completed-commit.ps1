[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# TaskCompleted hook: stages all changes, generates commit message via mmx, and commits.
# Falls back to a heuristic-generated message if mmx is unavailable.

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    exit 0
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

# Clean up any stale index.lock left by interrupted prior runs.
$gitDirRaw = & git -C $projectRoot rev-parse --git-dir 2>$null
$gitDir = if ($gitDirRaw -is [array]) { $gitDirRaw[0] } else { [string]$gitDirRaw }
if ([string]::IsNullOrWhiteSpace($gitDir)) { $gitDir = '.git' }
if (-not [System.IO.Path]::IsPathRooted($gitDir)) {
    $gitDir = Join-Path $projectRoot $gitDir
}
$lockPath = Join-Path $gitDir 'index.lock'
if (Test-Path -LiteralPath $lockPath) {
    Remove-Item -LiteralPath $lockPath -Force -ErrorAction SilentlyContinue
}

Push-Location -LiteralPath $projectRoot
try {
    # Stage everything and capture stderr properly using cmd.exe to avoid PowerShell pipe quirks.
    [Console]::Error.WriteLine("[task-completed-commit] Staging files...")
    $addResult = cmd.exe /c "git add -A" 2>&1
    $addExit = $LASTEXITCODE
    [Console]::Error.WriteLine("[task-completed-commit] git add exit: $addExit")
    if ($addExit -ne 0) {
        [Console]::Error.WriteLine("[task-completed-commit] git add failed: $addResult")
        exit $addExit
    }

    # Get the list of staged files.
    $diffLines = & git diff --cached --name-only 2>&1
    $diffExit = $LASTEXITCODE
    [Console]::Error.WriteLine("[task-completed-commit] Staged files: $($diffLines -join ', ')")
    if ($diffExit -ne 0) {
        [Console]::Error.WriteLine("[task-completed-commit] git diff failed: $diffLines")
        exit $diffExit
    }
    $changedFiles = @($diffLines | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    if ($changedFiles.Count -eq 0) {
        [Console]::Error.WriteLine("[task-completed-commit] Nothing to commit")
        exit 0
    }

    # Get a short stat for the AI prompt.
    $statLines = & git diff --cached --stat 2>&1
    $statText = ($statLines -join "`n")

    # Build prompt for mmx.
    $fileList = ($changedFiles | ForEach-Object { "  - $_" }) -join "`n"
    $prompt = "Generate a single-line conventional commit message for these staged changes.`n`nFiles changed:`n$fileList`n`nDiff stat:`n$statText`n`nReply with ONLY the commit message line (no explanation, no quotes). Use format `<type>: <subject>` where type is one of feat, fix, docs, chore, refactor, test, style, perf. Subject must be lowercase first letter, under 72 chars, no trailing period."

    $commitMessage = $null
    $mmxOutput = cmd.exe /c "mmx text chat --message `"$prompt`" --quiet --output json" 2>&1
    $mmxExit = $LASTEXITCODE
    if ($mmxExit -eq 0 -and -not [string]::IsNullOrWhiteSpace($mmxOutput)) {
        try {
            $mmxJson = $mmxOutput | ConvertFrom-Json
            if ($null -ne $mmxJson.text) {
                $commitMessage = ([string]$mmxJson.text).Trim()
            } elseif ($null -ne $mmxJson.response) {
                $commitMessage = ([string]$mmxJson.response).Trim()
            } elseif ($null -ne $mmxJson.content) {
                $commitMessage = ([string]$mmxJson.content).Trim()
            }
        } catch {
            # Fallback: take first non-empty line of raw output.
            $firstLine = ($mmxOutput -split "`n" | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -First 1)
            if ($null -ne $firstLine) { $commitMessage = $firstLine.Trim() }
        }
    }

    # Sanity-check: must look like a conventional commit `<type>: <subject>`.
    if ($null -eq $commitMessage -or $commitMessage -notmatch '^(feat|fix|docs|chore|refactor|test|style|perf)\s*:\s*\S') {
        # Heuristic fallback: pick type by directory majority.
        $allDocs = $true; $allChore = $true
        foreach ($f in $changedFiles) {
            $n = $f.Replace('\', '/').TrimStart('/')
            if ($n -notmatch '^docs/') { $allDocs = $false }
            if ($n -notmatch '^(\.claude/|package\.json$|tsconfig|\.eslintrc|\.prettierrc|next\.config)') { $allChore = $false }
        }
        $type = if ($allDocs) { 'docs' } elseif ($allChore) { 'chore' } else { 'feat' }
        $first = $changedFiles[0].Replace('\', '/')
        $commitMessage = "$type`: update $($first)"
    }

    [Console]::Error.WriteLine("[task-completed-commit] Committing: $commitMessage")

    $commitResult = cmd.exe /c "git commit -m `"$commitMessage`"" 2>&1
    $commitExit = $LASTEXITCODE
    if ($commitExit -ne 0) {
        [Console]::Error.WriteLine("[task-completed-commit] git commit failed: $commitResult")
        exit $commitExit
    }
} finally {
    Pop-Location
}

exit 0