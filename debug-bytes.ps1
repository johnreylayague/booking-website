$out = git diff --staged --name-status 2>$null
Write-Host ("Length=" + $out.Length)
Write-Host "Bytes:"
$bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
for ($i = 0; $i -lt $bytes.Length; $i++) {
    $b = $bytes[$i]
    $c = if ($b -lt 0x20 -or $b -gt 0x7E) { '.' } else { [char]$b }
    Write-Host ("  [{0:D3}] 0x{1:X2} '{2}'" -f $i, $b, $c)
}
Write-Host "---END---"