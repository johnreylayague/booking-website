$NameStatus = git diff --staged --name-status 2>$null
Write-Host "RAW:"
Write-Host "[$NameStatus]"
Write-Host "---"
foreach ($line in ($NameStatus -split "`r?`n")) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $parts = $line -split "`t", 2
    Write-Host ("LINE: [" + $line + "] PARTS=" + $parts.Count + " [0]=[" + $parts[0] + "] [1]=[" + $parts[1] + "]")
}