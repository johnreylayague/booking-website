# Stop hook: auto-commit pending changes with an AI-generated (or heuristic) message.
# Tries `mmx text chat` first; falls back to file-path-based grouping if mmx is unavailable.

$ErrorActionPreference = 'SilentlyContinue'

# --- Locate repo (handles worktrees) ---
$repoRoot = git rev-parse --show-toplevel 2>$null
if ([string]::IsNullOrEmpty($repoRoot)) { exit 0 }
Set-Location $repoRoot

# --- Bail if git identity missing (commit would fail anyway) ---
$userName  = git config user.name  2>$null
$userEmail = git config user.email 2>$null
if ([string]::IsNullOrEmpty($userName) -or [string]::IsNullOrEmpty($userEmail)) { exit 0 }

# --- Bail if nothing to commit ---
$status = git status --porcelain 2>$null
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

# --- Stage everything ---
git add -A 2>$null
if ($LASTEXITCODE -ne 0) { exit 0 }

# --- Snapshot the staged change for message generation ---
$nameStatus = git diff --staged --name-status 2>$null
$diffStat   = git diff --staged --stat         2>$null
$diffBody   = git diff --staged                 2>$null

function Clean-MmxText {
    param([string]$Text)
    if ([string]::IsNullOrWhiteSpace($Text)) { return $null }
    $t = $Text.Trim()
    # Strip wrapping code fences the model sometimes adds
    $t = $t -replace '(?s)^```[a-zA-Z]*\r?\n', '' -replace '\r?\n```\s*$', ''
    # Strip a single leading bullet / dash
    $t = $t -replace '^[-\*•]\s+', ''
    # Strip a single pair of wrapping quotes
    $t = $t -replace '^[''"]', '' -replace '[''"]$', ''
    # Drop any preamble lines before the first conventional-commit-looking line
    $lines = $t -split '\r?\n'
    $start = 0
    for ($i = 0; $i -lt $lines.Length; $i++) {
        if ($lines[$i] -match '^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([\w\-./]+\))?!?:') {
            $start = $i; break
        }
    }
    $t = ($lines[$start..($lines.Length - 1)] -join "`n").Trim()
    if ([string]::IsNullOrWhiteSpace($t)) { return $null }
    if ($t.Length -gt 800) { $t = $t.Substring(0, 800).TrimEnd() + '...' }
    return $t
}

function Get-MmxCommitMessage {
    param([string]$NameStatus, [string]$DiffStat, [string]$DiffBody)

    # Truncate diff so the prompt stays small
    $diffSample = ($DiffBody -split '\r?\n' | Select-Object -First 120) -join "`n"

    $prompt = @"
Generate ONE concise conventional commit message for these staged changes.

Rules:
- Format: <type>(<scope>): <subject>  (e.g. "feat(auth): add SSO login")
- Types: feat | fix | docs | style | refactor | perf | test | build | ci | chore | revert
- Scope: optional short area name; omit if unclear
- Subject: imperative mood, no period, <= 72 chars
- If multiple unrelated groups exist, pick the most significant one for the subject
- After a blank line you MAY add a short body listing the grouped changes (one bullet per group, prefix "- ")
- Output ONLY the commit message. No prose, no code fences, no quotes.

Files (status\tpath):
$NameStatus

Stats:
$DiffStat

Diff sample (truncated):
$diffSample
"@

    # Non-interactive mmx invocation (per .claude/skills/mmx/SKILL.md)
    $json = mmx text chat `
        --message $prompt `
        --system  'You write terse conventional commit messages. Output ONLY the message.' `
        --quiet --output json --max-tokens 300 2>$null

    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($json)) { return $null }

    try {
        $obj = ConvertFrom-Json $json -ErrorAction SilentlyContinue
    } catch { return $null }

    # Try the common response shapes
    $candidates = @()
    if ($obj.PSObject.Properties['content'] -and $obj.content) {
        $candidates += $obj.content | ForEach-Object { $_.text }
    }
    if ($obj.PSObject.Properties['text'])   { $candidates += @($obj.text) }
    if ($obj.PSObject.Properties['message'] -and $obj.message) {
        $candidates += @($obj.message.content)
        $candidates += @($obj.message.text)
    }
    if ($obj.PSObject.Properties['choices'] -and $obj.choices) {
        $candidates += @($obj.choices[0].message.content)
        $candidates += @($obj.choices[0].text)
    }

    foreach ($c in $candidates) {
        $clean = Clean-MmxText ([string]$c)
        if ($clean) { return $clean }
    }
    return $null
}

function Get-HeuristicCommitMessage {
    param([string]$NameStatus)

    if ([string]::IsNullOrWhiteSpace($NameStatus)) {
        return 'chore: auto-commit pending changes'
    }

    # Bucket files by inferred conventional-commit type
    $groups = [ordered]@{
        feat     = New-Object System.Collections.Generic.List[string]
        fix      = New-Object System.Collections.Generic.List[string]
        docs     = New-Object System.Collections.Generic.List[string]
        refactor = New-Object System.Collections.Generic.List[string]
        test     = New-Object System.Collections.Generic.List[string]
        chore    = New-Object System.Collections.Generic.List[string]
    }

    foreach ($line in ($NameStatus -split '\r?\n')) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        $parts = $line -split "`t", 2
        if ($parts.Count -lt 2) { continue }
        $statusChar = $parts[0].Trim()
        $path       = $parts[1].Trim()
        $pathLower  = $path.ToLower()

        $bucket = 'chore'
        if ($pathLower -match '(^|/)docs?(/|$)' -or $pathLower -match '\.md$') {
            $bucket = 'docs'
        } elseif ($pathLower -match '(__tests__|\.test\.|\.spec\.|/tests?/)') {
            $bucket = 'test'
        } elseif ($pathLower -match '\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|rb|php)$') {
            if ($statusChar -eq 'A') { $bucket = 'feat' }
            elseif ($statusChar -match '^[MD]') { $bucket = 'refactor' }
            else { $bucket = 'chore' }
        } elseif ($statusChar -match '^[AMD]') {
            $bucket = 'chore'
        }

        if (-not $groups[$bucket].Contains($path)) {
            $groups[$bucket].Add($path)
        }
    }

    # Pick the most-significant bucket (feat > fix > refactor > test > docs > chore)
    $priority = 'feat','fix','refactor','test','docs','chore'
    $primary = $null
    foreach ($b in $priority) {
        if ($groups[$b].Count -gt 0) { $primary = $b; break }
    }
    if (-not $primary) { return 'chore: auto-commit pending changes' }

    # Derive scope from top-level directory of the primary bucket (when uniform)
    $primaryFiles = $groups[$primary]
    $topDirs = $primaryFiles | ForEach-Object {
        ($_ -split '[\\/]')[0]
    } | Sort-Object -Unique

    $scope = $null
    if ($topDirs.Count -eq 1 -and $topDirs[0] -ne '' -and $topDirs[0] -notmatch '\.') {
        $scope = $topDirs[0]
    } elseif ($primaryFiles.Count -eq 1) {
        $leaf = ($primaryFiles[0] -split '[\\/]')[-1]
        $base = [System.IO.Path]::GetFileNameWithoutExtension($leaf)
        if ($base -and $base.Length -le 24) { $scope = $base }
    }

    # Build subject: summarize the primary bucket in a few words
    $count = $primaryFiles.Count
    $subject = switch ($primary) {
        'feat'     { if ($count -eq 1) { "add $($primaryFiles[0])" } else { "add $count files" } }
        'fix'      { if ($count -eq 1) { "fix issue in $($primaryFiles[0])" } else { "fix $count files" } }
        'refactor' { if ($count -eq 1) { "refactor $($primaryFiles[0])" } else { "refactor $count files" } }
        'docs'     { if ($count -eq 1) { "update docs ($($primaryFiles[0]))" } else { "update $count docs" } }
        'test'     { if ($count -eq 1) { "add test for $($primaryFiles[0])" } else { "update $count tests" } }
        default    { if ($count -eq 1) { "update $($primaryFiles[0])" } else { "update $count files" } }
    }
    if ($subject.Length -gt 72) { $subject = $subject.Substring(0, 72).TrimEnd() }

    $header = if ($scope) { "${primary}(${scope}): ${subject}" } else { "${primary}: ${subject}" }

    # Optional body listing other buckets if there are several groups
    $body = ''
    $otherBuckets = @()
    foreach ($b in $priority) {
        if ($b -eq $primary) { continue }
        if ($groups[$b].Count -gt 0) {
            $otherBuckets += "$($b): $($groups[$b].Count) file(s)"
        }
    }
    if ($otherBuckets.Count -gt 0) {
        $body = "`n`nAlso: " + ($otherBuckets -join ', ')
    }

    return ($header + $body)
}

# --- Generate the commit message ---
$message = Get-MmxCommitMessage -NameStatus $nameStatus -DiffStat $diffStat -DiffBody $diffBody
if (-not $message) {
    $message = Get-HeuristicCommitMessage -NameStatus $nameStatus
}

git commit -m $message 2>$null
exit 0