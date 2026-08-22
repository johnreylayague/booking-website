# Mimic the hook's exact scope logic
$primaryFiles = @('docs/another.md')

$topDirs = @()
foreach ($p in $primaryFiles) {
    $first = ($p -split '[\\/]')[0]
    if (-not ($topDirs -contains $first)) { $topDirs += $first }
}

Write-Host ("topDirs Count=" + $topDirs.Count)
Write-Host ("topDirs[0]=[" + $topDirs[0] + "]")
Write-Host ("topDirs[0] -eq '' -> " + ($topDirs[0] -eq ''))
Write-Host ("topDirs[0] -notmatch '\\.' -> " + ($topDirs[0] -notmatch '\.'))

$scope = $null
if ($topDirs.Count -eq 1 -and $topDirs[0] -ne '' -and $topDirs[0] -notmatch '\.') {
    Write-Host "FIRST BRANCH FIRED"
    $scope = $topDirs[0]
} else {
    Write-Host "FIRST BRANCH DID NOT FIRE"
}

Write-Host ("scope=" + $scope)