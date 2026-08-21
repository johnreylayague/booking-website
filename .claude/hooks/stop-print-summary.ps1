# stop-print-summary.ps1
#
# Stop hook: on every stop, print a summary of the assistant's last response.
# Reads the latest assistant text from the transcript and emits a one-line
# summary. Never blocks the stop.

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
    # Summarize: collapse whitespace, take up to 400 chars, break at last space
    # to avoid cutting mid-word. Falls back to first 200 chars if no space found.
    $collapsed = ($lastText.Trim() -replace '\s+', ' ')
    $summary = $collapsed
    if ($summary.Length -gt 400) {
        $summary = $summary.Substring(0, 400)
        $lastSpace = $summary.LastIndexOf(' ')
        if ($lastSpace -gt 200) {
            $summary = $summary.Substring(0, $lastSpace)
        } else {
            $summary = $summary.Substring(0, 200)
        }
        $summary += '...'
    }
    Write-Output "Summary: $summary"
}

exit 0