# .claude/hooks/stop-nextjs-check.ps1
#
# Stop hook: check Next.js/TypeScript build for errors via type-check.
# Silent if no errors. Uses MiniMax LLM to summarize if errors are found.

function Write-HookMsg($text) {
    $json = @{ systemMessage = $text } | ConvertTo-Json -Depth 2 -Compress
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
}

function Write-HookLog($level, $text) {
    $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [$level] $text"
    $logPath = "$env:TEMP\stop-nextjs-check.log"
    try { Out-File -FilePath $logPath -Append -Encoding UTF8 -InputObject $line -ErrorAction Stop } catch {}
}

$repoRoot = (& git rev-parse --show-toplevel 2>&1 | Out-String).Trim()
if ([string]::IsNullOrWhiteSpace($repoRoot) -or $repoRoot -like "fatal:*") {
    Write-HookLog "SKIP" "not in a git repo"
    exit 0
}

Write-HookLog "INFO" "Running TypeScript type check..."

$tsOutput = & npx tsc --noEmit 2>&1 | Out-String
$tsExitCode = $LASTEXITCODE

if ($tsExitCode -eq 0) {
    Write-HookLog "INFO" "No TypeScript errors found."
    exit 0
}

# Errors found — build summary
$tsOutput = $tsOutput.Trim()
Write-HookLog "INFO" "TypeScript errors found (exit $tsExitCode):`n$tsOutput"

if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"))) {
    Write-HookMsg "[nextjs-check] TypeScript errors found:`n$tsOutput"
    exit 0
}

# Use MiniMax LLM to summarize
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$body = @{
    model     = "MiniMax-M3"
    messages  = @(@{
        role    = "user"
        content = "The following TypeScript/Next.js build errors were found. Give a concise 1-2 sentence summary of what is broken and which file(s) are likely responsible. Be specific. User is a developer. Output only the summary, nothing else.`n`nErrors:`n$tsOutput"
    })
    max_tokens = 300
} | ConvertTo-Json -Depth 5 -Compress

try {
    $raw = Invoke-WebRequest -Uri "https://api.minimax.io/anthropic/v1/messages" `
        -Method Post `
        -Headers @{ "x-api-key" = [Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"); "Content-Type" = "application/json" } `
        -Body $body `
        -TimeoutSec 30 `
        -UseBasicParsing

    $respObj = $raw.Content | ConvertFrom-Json
    $textObj = $respObj.content | Where-Object { $_.type -eq 'text' } | Select-Object -First 1

    if ($textObj) {
        $summary = $textObj.text.Trim()
        $msg = "[nextjs-check] Build error: $summary"
        Write-HookLog "INFO" $msg
        Write-HookMsg $msg
    } else {
        Write-HookMsg "[nextjs-check] TypeScript errors:`n$tsOutput"
    }
} catch {
    Write-HookMsg "[nextjs-check] TypeScript errors:`n$tsOutput"
}

exit 0
