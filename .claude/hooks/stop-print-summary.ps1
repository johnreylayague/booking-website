# .claude/hooks/stop-print-summary.ps1
#
# Stop hook: inject a prompt into Claude's context asking it to write a
# short session summary on the next user turn. Mirrors stop-auto-commit's
# pattern — no external API, no fallback, no config to maintain.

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
