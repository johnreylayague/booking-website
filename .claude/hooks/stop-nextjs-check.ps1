# .claude/hooks/stop-nextjs-check.ps1
#
# Stop hook: check Next.js dev server for errors and report via MiniMax LLM.
# Silent if no errors. Surfaces a summary if there are any.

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

$port = "3000"
$devServerUrl = "http://localhost:$port"

# Try to get errors from the Next.js dev server
try {
    $resp = Invoke-WebRequest -Uri "$devServerUrl/__nextjs_errors?onerror=true" `
        -Method Get `
        -Headers @{ "x-nextjs-router" = "yes" } `
        -TimeoutSec 5 `
        -UseBasicParsing `
        -ErrorAction SilentlyContinue

    $errors = $resp.Content | ConvertFrom-Json -ErrorAction SilentlyContinue
} catch {
    # Server not reachable — silent exit
    exit 0
}

# If no errors, exit silently
if (-not $errors -or $errors.errorCount -eq 0 -or ($errors.errors -and @($errors.errors).Count -eq 0)) {
    exit 0
}

# Build error summary for the LLM
$errorList = $errors.errors | ForEach-Object { "$($_.message) [$_]" } | Select-Object -First 10
$errorSummary = $errorList -join "`n"

if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"))) {
    # No LLM — just surface raw errors
    $msg = "[nextjs-check] Next.js has $($errors.errorCount) error(s):`n$errorSummary"
    Write-HookLog "INFO" $msg
    Write-HookMsg $msg
    exit 0
}

# Use MiniMax LLM to summarize errors
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$body = @{
    model     = "MiniMax-M3"
    messages  = @(@{
        role    = "user"
        content = "A Next.js dev server has the following errors. Give a concise 1-2 sentence summary of what is broken and which file(s) are likely responsible. Be specific. User is a developer. Output only the summary, nothing else.`n`nErrors:`n$errorSummary"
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
        $msg = "[nextjs-check] Next.js error: $summary"
        Write-HookLog "INFO" $msg
        Write-HookMsg $msg
    } else {
        $msg = "[nextjs-check] Next.js has $($errors.errorCount) error(s) (LLM summary unavailable):`n$errorSummary"
        Write-HookLog "WARN" "No text in LLM response"
        Write-HookMsg $msg
    }
} catch {
    $msg = "[nextjs-check] Next.js has $($errors.errorCount) error(s) (LLM call failed):`n$errorSummary"
    Write-HookLog "ERROR" $_.Exception.Message
    Write-HookMsg $msg
}

exit 0
