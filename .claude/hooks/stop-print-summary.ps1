# .claude/hooks/stop-print-summary.ps1
#
# Stop hook: inject a session-summary prompt into Claude's context — but only
# when the LAST assistant message included a tool call. Plain chat replies
# never trigger, so the recap doesn't loop.

$rawInput = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($rawInput)) { exit 0 }

try {
    $hookInput = $rawInput | ConvertFrom-Json -ErrorAction Stop
    $transcriptPath = $hookInput.transcript_path
} catch {
    exit 0
}

if (-not $transcriptPath -or -not (Test-Path -LiteralPath $transcriptPath)) { exit 0 }

# Walk the transcript once and remember only the LAST assistant entry.
# Earlier turns are irrelevant — we only care whether *this turn* used tools.
$lastAssistant = $null
foreach ($line in Get-Content -LiteralPath $transcriptPath -ErrorAction SilentlyContinue) {
    $line = $line.Trim()
    if ([string]::IsNullOrEmpty($line)) { continue }
    try {
        $entry = $line | ConvertFrom-Json -ErrorAction Stop
    } catch { continue }
    if ($entry.type -eq 'assistant' -and $entry.message -and $entry.message.content) {
        $lastAssistant = $entry
    }
}

if (-not $lastAssistant) { exit 0 }

$hasToolUse = $lastAssistant.message.content | Where-Object { $_.type -eq 'tool_use' }
if (-not $hasToolUse) { exit 0 }

$prompt = @"
Quick session summary. Write 3-6 short bullets covering:
- What was created, changed, or removed this session
- Key decisions made (tooling, approach, scope)
- Anything still pending or worth following up

Keep it brief and grounded in what actually happened in this conversation. Don't speculate or reference prior sessions. Output just the bullets, no preamble or headings.
"@

$response = @{
    continue           = $true
    hookSpecificOutput = @{
        hookEventName     = 'Stop'
        additionalContext = $prompt
    }
}
[Console]::Out.WriteLine(($response | ConvertTo-Json -Depth 5 -Compress))
exit 0
