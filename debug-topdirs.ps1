$nameStatus = git diff --staged --name-status 2>$null

$groups = @{
    feat     = @()
    fix      = @()
    docs     = @()
    refactor = @()
    test     = @()
    chore    = @()
}

foreach ($line in ($nameStatus -split "`r?`n")) {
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

Write-Host "BUCKETS:"
foreach ($k in @('feat','fix','docs','refactor','test','chore')) {
    Write-Host ("  $k : Count=" + $groups[$k].Count)
    foreach ($p in $groups[$k]) {
        Write-Host ("    - [$p] first-dir=[" + (($p -split '[\\/]')[0]) + "]")
    }
}

$primaryFiles = $groups['docs']
Write-Host ""
Write-Host ("primary=docs Count=" + $primaryFiles.Count)

$topDirs = @()
foreach ($p in $primaryFiles) {
    $first = ($p -split '[\\/]')[0]
    if (-not ($topDirs -contains $first)) { $topDirs += $first }
}
Write-Host ("topDirs Count=" + $topDirs.Count + " content=[" + ($topDirs -join '|') + "]")