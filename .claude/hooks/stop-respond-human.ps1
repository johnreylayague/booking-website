# .claude/hooks/stop-respond-human.ps1
#
# Stop hook: inject a "respond like a normal human" instruction into
# Claude's context so every subsequent response in the session follows it.

$prompt = @"
Respond like a normal human, not like an AI.

- Use simple, easy-to-understand words.
- Keep explanations short and minimal.
- Get straight to the point.
- Don't over-explain unless I ask for more details.
- Don't use unnecessary formal language or filler.
- Explain technical things in simple terms.
- If something is unclear, ask me instead of guessing.
- Focus only on what I asked.
- Be natural and conversational.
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
