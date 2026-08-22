$out = git diff --staged --name-status 2>$null
Write-Host ("Type: " + $out.GetType().FullName)
Write-Host ("Length: " + $out.Length)
for ($i = 0; $i -lt $out.Length; $i++) {
    Write-Host ("  [$i] = [" + $out[$i] + "]")
}

# Now check what splitting does
$split = $out -split "`r?`n"
Write-Host ""
Write-Host ("Split Type: " + $split.GetType().FullName)
Write-Host ("Split Length: " + $split.Length)
for ($i = 0; $i -lt $split.Length; $i++) {
    Write-Host ("  [$i] = [" + $split[$i] + "]")
}