# session-start-minimal-responses.ps1
#
# SessionStart hook: inject an instruction into the model's context telling
# it to keep every response minimal. Pairs with the project communication
# rules in CLAUDE.md (and the existing stop-force-hello.ps1 when active).

# Consume the SessionStart payload (we don't need its contents).
$null = [Console]::In.ReadToEnd()

$context = 'Communication rule for this session (project-wide): keep every response minimal. Answer the question first, summarize in plain English, be concise, do not dump information, only expand if asked. If a response spans more than 3 short paragraphs, end with a brief one-line summary capturing the core answer. Apply this rule on every turn.'

$payload = @{
    hookSpecificOutput = @{
        hookEventName     = 'SessionStart'
        additionalContext = $context
    }
} | ConvertTo-Json -Compress -Depth 5

Write-Output $payload
exit 0