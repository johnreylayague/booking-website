# Test the heuristic logic with a known multi-bucket input
$NameStatus = "A`tdocs/test-doc.md`nA`tsrc/test-feature.ts"

$groups = [ordered]@{
    feat     = New-Object System.Collections.Generic.List[string]
    fix      = New-Object System.Collections.Generic.List[string]
    docs     = New-Object System.Collections.Generic.List[string]
    refactor = New-Object System.Collections.Generic.List[string]
    test     = New-Object System.Collections.Generic.List[string]
    chore    = New-Object System.Collections.Generic.List[string]
}

foreach ($line in ($NameStatus -split "`r?`n")) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $parts = $line -split "`t", 2
    if ($parts.Count -lt 2) { continue }
    $statusChar = $parts[0].Trim()
    $path       = $parts[1].Trim()
    $pathLower  = $path.ToLower()

    Write-Host "Checking path: [$path] statusChar=[$statusChar]"

    $bucket = 'chore'
    if ($pathLower -match '(^|/)docs?(/|$)' -or $pathLower -match '\.md$') {
        Write-Host "  -> matched docs regex"
        $bucket = 'docs'
    } elseif ($pathLower -match '(__tests__|\.test\.|\.spec\.|/tests?/)') {
        $bucket = 'test'
    } elseif ($pathLower -match '\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|rb|php)$') {
        if ($statusChar -eq 'A') { $bucket = 'feat' }
        elseif ($statusChar -match '^[MD]') { $bucket = 'refactor' }
        else { $bucket = 'chore' }
        Write-Host "  -> matched code file, bucket=$bucket"
    }

    if (-not $groups[$bucket].Contains($path)) {
        $groups[$bucket].Add($path)
    }
}

Write-Host "---"
foreach ($k in $groups.Keys) {
    Write-Host "$k : $($groups[$k].Count) -> [$($groups[$k] -join ', ')]"
}