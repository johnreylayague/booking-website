$nameStatus = git diff --staged --name-status 2>$null

$groups = @{}
$groups['feat']     = New-Object System.Collections.Generic.List[string]
$groups['fix']      = New-Object System.Collections.Generic.List[string]
$groups['docs']     = New-Object System.Collections.Generic.List[string]
$groups['refactor'] = New-Object System.Collections.Generic.List[string]
$groups['test']     = New-Object System.Collections.Generic.List[string]
$groups['chore']    = New-Object System.Collections.Generic.List[string]

foreach ($line in ($nameStatus -split "`r?`n")) {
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
    }

    if (-not $groups[$bucket].Contains($path)) {
        $groups[$bucket].Add($path)
    }
}

Write-Host "GROUP COUNTS:"
foreach ($k in @('feat','fix','docs','refactor','test','chore')) {
    $list = $groups[$k]
    Write-Host ("  $k : Count=" + $list.Count)
    foreach ($item in $list) {
        Write-Host ("    - [$item]")
    }
}

# Replicate the heuristic subject logic
$primary = 'feat'
$primaryFiles = $groups[$primary]
Write-Host ""
Write-Host ("primary=$primary, Count=" + $primaryFiles.Count + ", [0]=[" + $primaryFiles[0] + "]")