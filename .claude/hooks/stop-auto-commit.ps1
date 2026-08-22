# Stop hook: auto-commit pending changes with a descriptive conventional commit message.
# Extracts semantic signals (added/removed symbols, sample added lines) from the diff so
# the message describes the INTENT of the change, not just the file count.
# Tries `mmx text chat` first; falls back to a signal-aware heuristic if mmx is unavailable.

$ErrorActionPreference = 'SilentlyContinue'

# Trailer appended to every auto-commit (per CLAUDE.md commit convention)
$coAuthorTrailer = "`n`nCo-Authored-By: Claude <noreply@anthropic.com>"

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

# Extract semantic signals so both the AI and the heuristic can describe intent.
# Returns a hashtable with AddedSymbols, RemovedSymbols, and Sample (truncated +lines).
function Get-DiffSignals {
    param([string]$DiffBody)

    $added   = @()
    $removed = @()
    $sample  = @()

    if (-not [string]::IsNullOrWhiteSpace($DiffBody)) {
        $lines  = $DiffBody -split '\r?\n'
        $sigAdd = '^\+\s*(?:export\s+default\s+|export\s+)?(?:async\s+)?(?:function|class|interface|type|const|let|var|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)'
        $sigRem = '^\-\s*(?:export\s+default\s+|export\s+)?(?:async\s+)?(?:function|class|interface|type|const|let|var|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)'

        $sampleCount = 0
        foreach ($line in $lines) {
            if ($sampleCount -lt 25 -and $line -match '^\+[^+]') {
                $sample += ($line -replace '^\+\s?', '')
                $sampleCount++
            }
            if ($line -match $sigAdd) {
                $name = $Matches[1]
                if ($added.Count -lt 12 -and -not ($added -contains $name)) { $added += $name }
            } elseif ($line -match $sigRem) {
                $name = $Matches[1]
                if ($removed.Count -lt 12 -and -not ($removed -contains $name)) { $removed += $name }
            }
        }
    }

    $sampleText = ($sample -join "`n")
    if ($sampleText.Length -gt 1500) { $sampleText = $sampleText.Substring(0, 1500) + '...' }
    return @{
        AddedSymbols   = $added
        RemovedSymbols = $removed
        Sample         = $sampleText
    }
}

$signals = Get-DiffSignals -DiffBody $diffBody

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
    param($NameStatus, [string]$DiffStat, [string]$DiffBody, $Signals)

    # Truncate diff so the prompt stays small
    $diffSample = ($DiffBody -split '\r?\n' | Select-Object -First 120) -join "`n"

    $addedList     = if ($Signals -and $Signals.AddedSymbols.Count   -gt 0) { ($Signals.AddedSymbols   -join ', ') } else { '(none detected)' }
    $removedList   = if ($Signals -and $Signals.RemovedSymbols.Count -gt 0) { ($Signals.RemovedSymbols -join ', ') } else { '(none detected)' }
    $contentSample = if ($Signals -and $Signals.Sample)                  { $Signals.Sample }                          else { '(no added lines)' }

    $prompt = @"
Generate ONE concise conventional commit message describing the INTENT of these staged changes — what the change does and why, not just which files moved.

Rules:
- Format: <type>(<scope>): <subject>  (e.g. "feat(auth): add SSO login")
- Types: feat | fix | docs | style | refactor | perf | test | build | ci | chore | revert
- Scope: optional short area name; omit if unclear
- Subject: imperative mood, no period, <= 72 chars, describes WHAT changed (e.g. "add user-type admin role", "fix null session in middleware"). Prefer referencing concrete symbols (function/type names) over file paths.
- If multiple unrelated groups exist, pick the most significant one for the subject
- After a blank line you MAY add a short body listing the grouped changes (one bullet per group, prefix "- ")
- Output ONLY the commit message. No prose, no code fences, no quotes.

Files (status\tpath):
$NameStatus

Stats:
$DiffStat

Symbols added:   $addedList
Symbols removed: $removedList

Sample of added lines:
$contentSample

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
    param($NameStatus, $Signals)

    if ([string]::IsNullOrWhiteSpace($NameStatus)) {
        return 'chore: auto-commit pending changes'
    }

    # Bucket files by inferred conventional-commit type. Plain hashtable + arrays
    # (List[string> interacts weirdly with PowerShell indexing/joining in some
    # contexts, so we use plain string arrays.)
    $groups = @{
        feat     = @()
        fix      = @()
        docs     = @()
        refactor = @()
        test     = @()
        chore    = @()
    }

    foreach ($line in $NameStatus) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        $parts = $line -split "`t", 2
        if ($parts.Count -lt 2) { continue }
        $statusChar = $parts[0].Trim()
        $path       = $parts[1].Trim()
        if ([string]::IsNullOrEmpty($path)) { continue }
        $pathLower  = $path.ToLower()

        $bucket = 'chore'
        if ($pathLower -match '(^|/)docs?(/|$)' -or $pathLower -match '\.md$') {
            $bucket = 'docs'
        } elseif ($pathLower -match '(__tests__|\.test\.|\.spec\.|/tests?/)') {
            $bucket = 'test'
        } elseif ($pathLower -match '\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|rb|php)$') {
            if ($statusChar -eq 'A') { $bucket = 'feat' }
            elseif ($statusChar -match '^[MD]') { $bucket = 'refactor' }
        }

        if (-not ($groups[$bucket] -contains $path)) {
            $groups[$bucket] += $path
        }
    }

    # Pick the most-significant bucket (feat > fix > refactor > test > docs > chore)
    $priority = 'feat','fix','refactor','test','docs','chore'
    $primary = $null
    foreach ($b in $priority) {
        if ($groups[$b].Count -gt 0) { $primary = $b; break }
    }
    if (-not $primary) { return 'chore: auto-commit pending changes' }

    $primaryFiles = $groups[$primary]
    $count        = $primaryFiles.Count

    # Derive scope from top-level directory of the primary bucket (when uniform)
    $topDirs = @()
    foreach ($p in $primaryFiles) {
        $first = ($p -split '[\\/]')[0]
        if (-not ($topDirs -contains $first)) { $topDirs += $first }
    }

    $scope = $null
    if ($topDirs.Count -eq 1 -and $topDirs[0] -ne '' -and $topDirs[0] -notmatch '\.') {
        $scope = $topDirs[0]
    } elseif ($count -eq 1) {
        $leafParts = $primaryFiles[0] -split '[\\/]'
        $leaf      = $leafParts[$leafParts.Length - 1]
        $base      = [System.IO.Path]::GetFileNameWithoutExtension($leaf)
        if ($base -and $base.Length -le 24) { $scope = $base }
    }
    # Sanitize scope (no parens, slashes, dots; conventional scopes are simple nouns)
    if ($scope) { $scope = ($scope -replace '[^A-Za-z0-9\-_]', '') }
    if ($scope -and $scope.Length -gt 24) { $scope = $scope.Substring(0, 24) }

    # Pick one representative path for single-file subjects (only the filename, not full path)
    $repName = $null
    if ($count -eq 1) {
        $leafParts = $primaryFiles[0] -split '[\\/]'
        $repName   = $leafParts[$leafParts.Length - 1]
    }

    # Prefer a concrete symbol from the diff over a file count or filename — this is
    # the key change that lets the heuristic describe WHAT changed, not just HOW MANY.
    $symbol = $null
    if ($Signals) {
        if ($primary -eq 'refactor' -and $Signals.RemovedSymbols.Count -gt 0) {
            $symbol = $Signals.RemovedSymbols[0]   # refactor often renames
        } elseif ($Signals.AddedSymbols.Count -gt 0) {
            $symbol = $Signals.AddedSymbols[0]
        }
    }
    if ($symbol) { $symbol = ($symbol -replace '[^A-Za-z0-9_$]', '') }
    if ($symbol -and $symbol.Length -gt 40) { $symbol = $symbol.Substring(0, 40) }

    # Build subject using symbol when available, falling back to filename / count
    if ($symbol) {
        switch ($primary) {
            'feat'     { $subject = "add $symbol" }
            'fix'      { $subject = "fix $symbol" }
            'refactor' { $subject = "refactor $symbol" }
            'test'     { $subject = "add test for $symbol" }
            'docs'     { $subject = "update docs ($symbol)" }
            default    { $subject = "update $symbol" }
        }
    } else {
        switch ($primary) {
            'feat'     { $subject = if ($count -eq 1) { "add $repName" } else { "add $count files" } }
            'fix'      { $subject = if ($count -eq 1) { "fix issue in $repName" } else { "fix $count files" } }
            'refactor' { $subject = if ($count -eq 1) { "refactor $repName" } else { "refactor $count files" } }
            'docs'     { $subject = if ($count -eq 1) { "update docs ($repName)" } else { "update $count docs" } }
            'test'     { $subject = if ($count -eq 1) { "add test for $repName" } else { "update $count tests" } }
            default    { $subject = if ($count -eq 1) { "update $repName" } else { "update $count files" } }
        }
    }
    if ($subject.Length -gt 72) { $subject = $subject.Substring(0, 72).TrimEnd() }

    if ($scope) { $header = "${primary}(${scope}): ${subject}" } else { $header = "${primary}: ${subject}" }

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
$message = Get-MmxCommitMessage -NameStatus $nameStatus -DiffStat $diffStat -DiffBody $diffBody -Signals $signals
if (-not $message) {
    $message = Get-HeuristicCommitMessage -NameStatus $nameStatus -Signals $signals
}

# Use two -m flags so the trailer lands as its own paragraph (blank line before it).
if (-not [string]::IsNullOrWhiteSpace($message)) {
    git commit -m $message -m $coAuthorTrailer 2>$null
}
exit 0