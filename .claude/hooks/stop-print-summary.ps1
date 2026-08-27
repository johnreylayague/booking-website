# .claude/hooks/stop-print-summary.ps1
#
# Stop hook: reads the transcript, extracts what was done this session,
# and prints a systemMessage so Claude shows a brief summary to the user
# as it stops.

$rawInput = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($rawInput)) { exit 0 }

try {
    $hookInput = $rawInput | ConvertFrom-Json -ErrorAction Stop
    $transcriptPath = $hookInput.transcript_path
} catch {
    exit 0
}

if (-not $transcriptPath -or -not (Test-Path -LiteralPath $transcriptPath)) { exit 0 }

# Collect all assistant messages from this session (the current stop event's transcript)
$assistantMessages = @()
foreach ($line in Get-Content -LiteralPath $transcriptPath -ErrorAction SilentlyContinue) {
    $line = $line.Trim()
    if ([string]::IsNullOrEmpty($line)) { continue }
    try {
        $entry = $line | ConvertFrom-Json -ErrorAction Stop
    } catch { continue }
    if ($entry.type -eq 'assistant' -and $entry.message -and $entry.message.content) {
        $assistantMessages += $entry
    }
}

if ($assistantMessages.Count -eq 0) { exit 0 }

# Use the last assistant message as the basis for the summary
$lastAssistant = $assistantMessages[-1]

# Build a concise description of what was done
$summaryParts = @()

# Tool uses
$toolUses = $lastAssistant.message.content | Where-Object { $_.type -eq 'tool_use' } | Select-Object -First 10
if ($toolUses) {
    $tools = $toolUses | ForEach-Object { $_.name } | Sort-Object -Unique
    $summaryParts += "Tools used: $($tools -join ', ')"
}

# Text content (assistant's actual response)
$textParts = $lastAssistant.message.content | Where-Object { $_.type -eq 'text' } | Select-Object -First 1
if ($textParts -and $textParts.text) {
    $text = $textParts.text.ToString().Trim()
    if ($text.Length -gt 300) {
        $text = $text.Substring(0, 297) + "..."
    }
    if ($text) {
        $summaryParts += "Last response: $text"
    }
}

if ($summaryParts.Count -eq 0) { exit 0 }

$summary = $summaryParts -join "`n"

$response = @{
    systemMessage = $summary
    continue      = $false
} | ConvertTo-Json -Depth 5 -Compress

[Console]::Out.WriteLine($response)
exit 0
