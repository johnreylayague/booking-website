# .claude/hooks/stop-nextjs-check.ps1
#
# Stop hook: check Next.js dev server errors and TypeScript build for errors.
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

function Get-NextJsMcpErrors {
    # Call the Next.js MCP JSON-RPC endpoint directly via HTTP from PowerShell.
    # The MCP server on port 3000 exposes a JSON-RPC endpoint wrapped in SSE.
    $body = '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_errors","arguments":{}}}'

    try {
        $raw = Invoke-WebRequest -Uri "http://localhost:3000/_next/mcp" `
            -Method Post `
            -Headers @{ "Content-Type" = "application/json"; "Accept" = "application/json, text/event-stream" } `
            -Body $body `
            -TimeoutSec 10 `
            -UseBasicParsing

        # Response is SSE-wrapped: "event: message\ndata: {...}\n\n"
        $raw.Content -split "`n" | ForEach-Object {
            if ($_ -match '^data:\s*(.+)$') {
                $data = $matches[1].Trim()
                $json = $data | ConvertFrom-Json -ErrorAction SilentlyContinue
                if ($json.result) {
                    $resultText = $json.result.content[0].text | ConvertFrom-Json -ErrorAction SilentlyContinue
                    if ($resultText) {
                        return $resultText.configErrors + $resultText.sessionErrors
                    }
                }
            }
        }
    } catch {
        Write-HookLog "WARN" "Could not reach Next.js MCP server: $_"
    }
    return @()
}

function Use-MiniMaxSummarize($errors) {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"))) {
        return $null
    }

    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

    $body = @{
        model      = "MiniMax-M3"
        messages   = @(@{
            role    = "user"
            content = "The following build/runtime errors were found. Give a concise 1-2 sentence summary of what is broken and which file(s) are likely responsible. Be specific. User is a developer. Output only the summary, nothing else.`n`nErrors:`n$errors"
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
            return $textObj.text.Trim()
        }
    } catch {
        Write-HookLog "WARN" "MiniMax summarize failed: $_"
    }
    return $null
}

$repoRoot = (& git rev-parse --show-toplevel 2>&1 | Out-String).Trim()
if ([string]::IsNullOrWhiteSpace($repoRoot) -or $repoRoot -like "fatal:*") {
    Write-HookLog "SKIP" "not in a git repo"
    exit 0
}

$allErrors = @()

# 1. Check Next.js MCP dev server for runtime/compile errors
Write-HookLog "INFO" "Checking Next.js dev server errors..."
$nextJsErrors = Get-NextJsMcpErrors
if ($nextJsErrors.Count -gt 0) {
    $nextJsErrorsStr = ($nextJsErrors | ForEach-Object { $_.message } | Where-Object { $_ } | Select-Object -Unique) -join "`n"
    Write-HookLog "INFO" "Next.js errors found:`n$nextJsErrorsStr"
    $allErrors += "[nextjs-dev-server]`n$nextJsErrorsStr"
} else {
    Write-HookLog "INFO" "No Next.js dev server errors found."
}

# 2. Check TypeScript
Write-HookLog "INFO" "Running TypeScript type check..."
$tsOutput = & npx tsc --noEmit 2>&1 | Out-String
$tsExitCode = $LASTEXITCODE

if ($tsExitCode -ne 0) {
    $tsOutput = $tsOutput.Trim()
    Write-HookLog "INFO" "TypeScript errors found (exit $tsExitCode):`n$tsOutput"
    $allErrors += "[typescript]`n$tsOutput"
} else {
    Write-HookLog "INFO" "No TypeScript errors found."
}

if ($allErrors.Count -eq 0) {
    exit 0
}

# 3. Report errors
$combinedErrors = $allErrors -join "`n`n"

$summary = Use-MiniMaxSummarize $combinedErrors
if ($summary) {
    $msg = "[nextjs-check] $summary"
    Write-HookLog "INFO" $msg
    Write-HookMsg $msg
} else {
    Write-HookMsg "[nextjs-check] Errors found:`n$combinedErrors"
}

exit 0
