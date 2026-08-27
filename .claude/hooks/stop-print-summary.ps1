# .claude/hooks/stop-print-summary.ps1
#
# Stop hook: reads the transcript, sends all assistant text to MiniMax,
# and prints a systemMessage with a short human-style summary as it stops.
#
# Surface success/fail in the TUI via `systemMessage` JSON — that's the only
# Stop hook output channel Claude Code shows to the user without blocking.

function Write-HookMsg($text) {
    $json = @{ systemMessage = $text } | ConvertTo-Json -Depth 2 -Compress
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
}

function Write-HookLog($level, $text) {
    $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [$level] $text"
    $logPath = "$env:TEMP\stop-print-summary.log"
    try { Out-File -FilePath $logPath -Append -Encoding UTF8 -InputObject $line -ErrorAction Stop } catch {}
}

$rawInput = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($rawInput)) {
    Write-HookLog "SKIP" "empty input"
    exit 0
}

try {
    $hookInput = $rawInput | ConvertFrom-Json -ErrorAction Stop
    $transcriptPath = $hookInput.transcript_path
} catch {
    Write-HookLog "SKIP" "failed to parse JSON"
    exit 0
}

if (-not $transcriptPath -or -not (Test-Path -LiteralPath $transcriptPath)) {
    Write-HookLog "SKIP" "transcript path missing or file not found: $transcriptPath"
    exit 0
}

# Collect every assistant text block from this session
$assistantTexts = @()
foreach ($line in Get-Content -LiteralPath $transcriptPath -ErrorAction SilentlyContinue) {
    $line = $line.Trim()
    if ([string]::IsNullOrEmpty($line)) { continue }
    try {
        $entry = $line | ConvertFrom-Json -ErrorAction Stop
    } catch { continue }
    if ($entry.type -eq 'assistant' -and $entry.message -and $entry.message.content) {
        $texts = $entry.message.content | Where-Object { $_.type -eq 'text' -and $_.text }
        foreach ($t in $texts) {
            $txt = $t.text.ToString().Trim()
            if ($txt) { $assistantTexts += $txt }
        }
    }
}

if ($assistantTexts.Count -eq 0) {
    Write-HookLog "SKIP" "no assistant texts found in transcript"
    exit 0
}

$combined = ($assistantTexts -join "`n`n")
if ([string]::IsNullOrWhiteSpace($combined)) {
    Write-HookLog "SKIP" "combined text is empty"
    exit 0
}

$apiKey = [Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User")
if ([string]::IsNullOrWhiteSpace($apiKey)) {
    $skipText = "[stop-summary] Skipped: MINIMAX_API_KEY not set"
    Write-HookLog "SKIP" $skipText
    Write-HookMsg $skipText
    exit 0
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$prompt = "Write 2-4 short bullets summarizing what happened in this coding session. Talk like a regular person, not an AI. Use simple words. Keep it short. Skip filler. Get to the point. No preamble. Just the bullets.`n`n$combined"

$body = @{
    model      = "MiniMax-M3"
    messages   = @(@{
        role    = "user"
        content = $prompt
    })
    max_tokens = 300
} | ConvertTo-Json -Depth 5 -Compress

try {
    $raw = Invoke-WebRequest -Uri "https://api.minimax.io/anthropic/v1/messages" `
        -Method Post `
        -Headers @{
            "x-api-key"         = $apiKey
            "Content-Type"      = "application/json"
            "anthropic-version" = "2023-06-01"
        } `
        -Body $body `
        -TimeoutSec 30 `
        -UseBasicParsing

    $resp = $raw.Content | ConvertFrom-Json
    $textObj = $resp.content | Where-Object { $_.type -eq 'text' } | Select-Object -First 1

    if ($textObj -and $textObj.text) {
        $summary = $textObj.text.ToString().Trim()
        if ($summary) {
            $successText = "[stop-summary] $summary"
            Write-HookLog "SUCCESS" $summary
            Write-HookMsg $successText
        } else {
            $failText = "[stop-summary] Failed: summary text was empty"
            Write-HookLog "FAIL" $failText
            Write-HookMsg $failText
        }
    } else {
        $failText = "[stop-summary] Failed: no text object in response"
        Write-HookLog "FAIL" $failText
        Write-HookMsg $failText
    }
} catch {
    $errMsg = $_.Exception.Message
    $failText = "[stop-summary] Failed: $errMsg"
    Write-HookLog "ERROR" $failText
    Write-HookMsg $failText
}

exit 0