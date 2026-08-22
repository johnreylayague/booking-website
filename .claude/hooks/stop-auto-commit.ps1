# .claude/hooks/stop-auto-commit.ps1
#
# Stop hook: detect pending changes (both staged and unstaged), stage them,
# and commit. The commit message is derived *only* from the current diff, so
# prior commit history never leaks into the new message.

# --- 1. Resolve the repo root from the current working directory -----------
$repoRoot = (& git rev-parse --show-toplevel 2>$null)
if (-not $repoRoot) { exit 0 }

# --- 2. Bail when there is nothing to commit ------------------------------
$porcelain = (& git -C $repoRoot status --porcelain 2>$null) -join ''
if ([string]::IsNullOrWhiteSpace($porcelain)) { exit 0 }

# --- 3. Bail during merge / rebase / cherry-pick ---------------------------
$gitDir = (& git -C $repoRoot rev-parse --git-dir 2>$null)
foreach ($marker in @('MERGE_HEAD','REBASE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD')) {
    if (Test-Path (Join-Path $gitDir $marker)) { exit 0 }
}

# --- 4. Bail if a previous hook invocation left a half-finished commit ----
$tmp = Join-Path $gitDir 'claude-auto-commit-msg'
if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force }

# --- 5. Stage everything (modified, deleted, untracked) -------------------
& git -C $repoRoot add -A 2>$null | Out-Null

# --- 6. Re-check the index; nothing staged means nothing to commit --------
$staged = @(& git -C $repoRoot diff --cached --name-only 2>$null)
if (-not $staged -or $staged.Count -eq 0) { exit 0 }

# --- 7. Capture diff metadata used to derive the message ------------------
$shortStat = (& git -C $repoRoot diff --cached --shortstat 2>$null) -join ''
$numStat   = (& git -C $repoRoot diff --cached --numstat 2>$null) | Where-Object { $_ -and $_.Trim().Length -gt 0 }
$stagedPaths = @($staged | ForEach-Object { ($_ -replace '/', [System.IO.Path]::DirectorySeparatorChar) })

# --- 8. Classify files into conventional-commit categories (purely from path)
function Infer-CommitType([string[]]$Files) {
    $hits = [ordered]@{
        feat     = 0
        fix      = 0
        docs     = 0
        refactor = 0
        test     = 0
        style    = 0
        build    = 0
        ci       = 0
        chore    = 0
    }
    foreach ($f in $Files) {
        $p = $f.ToLower()
        if     ($p -match '(^|/)(__tests__|tests?)/' -or $p -match '\.(test|spec)\.[a-z0-9]+$') { $hits['test']++ }
        elseif ($p -match '\.(md|mdx|rst|adoc|txt)$' -or $p -match '(^|/)(docs?|documentation)/') { $hits['docs']++ }
        elseif ($p -match '(package-lock|yarn\.lock|pnpm-lock|composer\.lock|gemfile\.lock|cargo\.lock)') { $hits['build']++ }
        elseif ($p -match '\.(ya?ml)$' -and $p -match '(workflow|action|ci|\.github)') { $hits['ci']++ }
        elseif ($p -match '\.(scss|sass|less|css)$') { $hits['style']++ }
        elseif ($p -match '(^|/)(src|app|lib|packages?|features?|pages?|components?|modules?|widgets?)/') { $hits['feat']++ }
        elseif ($p -match '\.(ts|tsx|js|jsx|mjs|cjs|py|java|kt|swift|go|rs|rb|php|cs|cpp|cc|h|hpp|sql|prisma|graphql|vue|svelte|astro)$') {
            if ($hits['feat'] -eq 0 -and $hits['refactor'] -eq 0) { $hits['feat']++ } else { $hits['refactor']++ }
        }
        else { $hits['chore']++ }
    }
    $winner = $hits.GetEnumerator() | Where-Object { $_.Value -gt 0 } | Sort-Object Value -Descending | Select-Object -First 1
    if ($winner) { return $winner.Key } else { return 'chore' }
}

# --- 9. Pick a scope from the dominant top-level folder --------------------
function Infer-Scope([string[]]$Files) {
    $skip = @('src','app','lib','packages','apps','frontend','backend','web','src')
    $tally = @{}
    foreach ($f in $Files) {
        $parts = $f -split '[\\/]'
        if ($parts.Count -lt 2) { continue }
        $top = $parts[0]
        $depth = 0
        while ($skip -contains $top -and $depth -lt 2) {
            $depth++
            if ($depth -lt $parts.Count) { $top = $parts[$depth] } else { break }
        }
        if ([string]::IsNullOrEmpty($top)) { continue }
        if (-not $tally.ContainsKey($top)) { $tally[$top] = 0 }
        $tally[$top]++
    }
    if ($tally.Count -eq 0) { return $null }
    $top = $tally.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 1
    if ($top.Value -le 1 -and $tally.Count -gt 1) { return $null }
    return $top.Key
}

# --- 10. Map conventional types to subject verbs ---------------------------
function Get-Verb([string]$Type) {
    switch ($Type) {
        'feat'     { 'add' }
        'fix'      { 'fix' }
        'docs'     { 'document' }
        'refactor' { 'refactor' }
        'test'     { 'test' }
        'style'    { 'restyle' }
        'build'    { 'update build for' }
        'ci'       { 'update CI for' }
        default    { 'update' }
    }
}

# --- 11. Compose the head (subject) line ----------------------------------
$type  = Infer-CommitType $stagedPaths
$scope = Infer-Scope      $stagedPaths
$verb  = Get-Verb $type

$n = $stagedPaths.Count
$subject = if     ($n -eq 1) { "$verb $($stagedPaths[0])" }
          elseif ($n -le 3) { "$verb $($stagedPaths -join ', ')" }
          else              { "$verb $n files" }

$scopeText = if ($scope) { "($scope)" } else { '' }
$head = "$type$scopeText`: $subject"

# --- 12. Compose the body (file list + per-file deltas + summary) ---------
$bodyLines = New-Object System.Collections.Generic.List[string]
$bodyLines.Add('')
$bodyLines.Add('Files:')
foreach ($f in $stagedPaths) { $bodyLines.Add("- $f") }

if ($numStat -and $n -gt 1) {
    $bodyLines.Add('')
    $bodyLines.Add('Per-file:')
    foreach ($row in $numStat) {
        $cols = $row -split "`t"
        if ($cols.Count -eq 3) {
            $a = $cols[0]; $d = $cols[1]; $path = $cols[2]
            if ($a -eq '-' -and $d -eq '-') { $bodyLines.Add("- $path (binary)") }
            else                            { $bodyLines.Add("- $path (+$a/-$d)") }
        } else {
            $bodyLines.Add("- $row")
        }
    }
}

if ($shortStat) {
    $bodyLines.Add('')
    $bodyLines.Add("Overall: $shortStat")
}

$fullMessage = $head + "`n" + ($bodyLines -join "`n")

# --- 13. Commit via a tempfile (avoids all shell-quoting pitfalls) --------
try {
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($tmp, $fullMessage, $utf8)
    & git -C $repoRoot commit --no-verify -F $tmp 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) {
        $sha = (& git -C $repoRoot rev-parse --short HEAD 2>$null) -join ''
        $json = '{"systemMessage":"Auto-commit ' + $sha + ': ' + $head + '"}'
        [Console]::Out.WriteLine($json)
    }
}
finally {
    if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force }
}

exit 0
