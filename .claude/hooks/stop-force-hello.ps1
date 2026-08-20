# stop-force-hello.ps1
#
# Stop hook: on every stop, print a one-line summary of the assistant's
# last text. No condition, no block — stop always proceeds.

$lastText = $null
try {
    $inputJson = [Console]::In.ReadToEnd()
    if (-not [string]::IsNullOrWhiteSpace($inputJson)) {
        $payload = $inputJson | ConvertFrom-Json
        $transcriptPath = $payload.transcript_path
        if ($transcriptPath -and (Test-Path $transcriptPath)) {
            $lines = @(Get-Content $transcriptPath -Tail 50 -ErrorAction SilentlyContinue)
            foreach ($line in $lines) {
                if ([string]::IsNullOrWhiteSpace($line)) { continue }
                $entry = $null
                try { $entry = $line | ConvertFrom-Json } catch { continue }
                $isAssistant = ($entry.PSObject.Properties['role'] -and $entry.role -eq 'assistant') -or
                               ($entry.PSObject.Properties['type'] -and $entry.type -eq 'assistant')
                if (-not $isAssistant) { continue }
                $content = $null
                if ($entry.PSObject.Properties['content']) {
                    $content = $entry.content
                } elseif ($entry.PSObject.Properties['message'] -and $entry.message.PSObject.Properties['content']) {
                    $content = $entry.message.content
                }
                if ($null -eq $content) { continue }
                $text = $null
                if ($content -is [array]) {
                    $pieces = @()
                    foreach ($block in $content) {
                        if ($block.PSObject.Properties['type'] -and $block.type -eq 'text' -and $block.PSObject.Properties['text']) {
                            $pieces += [string]$block.text
                        }
                    }
                    $text = $pieces -join "`n"
                } else {
                    $text = [string]$content
                }
                if ($text) { $lastText = $text }
            }
        }
    }
} catch {}

if ($lastText) {
    $summary = ($lastText.Trim() -replace '\s+', ' ')
    if ($summary.Length -gt 120) { $summary = $summary.Substring(0, 117) + '...' }
    Write-Output "Summary: $summary"
}

exit 0
