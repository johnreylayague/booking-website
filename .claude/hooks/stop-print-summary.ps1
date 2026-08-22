# .claude/hooks/stop-print-summary.ps1
#
# Stop hook: inject a session-summary prompt into Claude's context — but only
# when the last assistant turn did real work (had tool calls or a substantive
# text response). Short conversational exchanges skip the recap, so the hook
# doesn't fire noise on every Stop.

$rawInput = [Console]::In.ReadToEnd()
$shouldSummarize = $true  # default in case we can't read the transcript

if (-not [string]::IsNullOrWhiteSpace($rawInput)) {
    try {
        $hookInput = $rawInput | ConvertFrom-Json -ErrorAction Stop
        $transcriptPath = $hookInput.transcript_path
        if ($transcriptPath -and (Test-Path -LiteralPath $transcriptPath)) {
            $lastText = $null
            $hadTools = $false
            Get-Content -LiteralPath $transcriptPath -ErrorAction Stop | ForEach-Object {
                $line = $_.Trim()
                if ([string]::IsNullOrEmpty($line)) { return }
                $entry = $null
                try { $entry = $line | ConvertFrom-Json -ErrorAction Stop } catch { return }
                if ($entry.type -ne 'assistant') { return }
                if (-not $entry.message -or -not $entry.message.content) { return }

                $content = $entry.message.content
                if ($content | Where-Object { $_.type -eq 'tool_use' }) {
                    $script:hadTools = $true
                }
                $text = ($content | Where-Object { $_.type -eq 'text' -and $_.text } |
                    ForEach-Object { $_.text }) -join "`n"
                if (-not [string]::IsNullOrWhiteSpace($text)) {
                    $script:lastText = $text
                }
            }
            # Skip recap unless last turn actually used tools.
            # Pure-text responses never trigger, so chat loops don't loop.
            if (-not $hadTools) {
                $shouldSummarize = $false
            }
        }
    } catch { }
}

if (-not $shouldSummarize) { exit 0 }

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
