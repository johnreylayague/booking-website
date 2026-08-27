# .claude/hooks/stop-print-summary.ps1
#
# Stop hook: reads the transcript, sends all assistant text to MiniMax,
# and prints a systemMessage with a short human-style summary as it stops.

$rawInput = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($rawInput)) {
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: empty input" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
    exit 0
}

try {
    $hookInput = $rawInput | ConvertFrom-Json -ErrorAction Stop
    $transcriptPath = $hookInput.transcript_path
} catch {
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: failed to parse JSON" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
    exit 0
}

if (-not $transcriptPath -or -not (Test-Path -LiteralPath $transcriptPath)) {
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: transcript path missing or file not found: $transcriptPath" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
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
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: no assistant texts found in transcript" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
    exit 0
}

$combined = ($assistantTexts -join "`n`n")

if ([string]::IsNullOrWhiteSpace($combined)) {
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: combined text is empty" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
    exit 0
}

$apiKey = [Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User")
if ([string]::IsNullOrWhiteSpace($apiKey)) {
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: MINIMAX_API_KEY not set" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
    Write-HookMsg "[stop-summary] Skipped: MINIMAX_API_KEY not set"
    exit 0
}

# Stop hooks only show JSON stdout to the user; raw text is discarded.
function Write-HookMsg($text) {
    $json = @{ systemMessage = $text } | ConvertTo-Json -Depth 2 -Compress
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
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
            "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SUCCESS: $summary" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
            Write-HookMsg $summary
        } else {
            "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: summary text was empty" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
            exit 0
        }
    } else {
        "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] SKIP: no text object in response" | Out-File -FilePath "$env:TEMP\stop-print-summary-error.log" -Append -Encoding UTF8
        exit 0
    }
} catch {
    $errMsg = $_.Exception.Message
    $logPath = "$env:TEMP\stop-print-summary-error.log"
    $statusCode = ""
    $contentType = ""
    $contentLength = ""
    $rawHeaders = ""
    $respBody = ""
    try {
        $httpResp = $_.Exception.Response
        if ($httpResp) {
            $statusCode = [int]$httpResp.StatusCode
            $contentType = $httpResp.ContentType
            $contentLength = $httpResp.ContentLength
            $rawHeaders = ($httpResp.Headers | ForEach-Object { "$($_.Name): $($_.Value)" }) -join "; "
            try {
                $respStream = $httpResp.GetResponseStream()
                $reader = New-Object System.IO.StreamReader($respStream)
                $respBody = $reader.ReadToEnd()
                $reader.Close()
            } catch {}
        }
    } catch {}
    "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] ERROR: $errMsg | status=$statusCode ct=$contentType len=$contentLength headers=$rawHeaders body=$respBody" | Out-File -FilePath $logPath -Append -Encoding UTF8
    Write-HookMsg "[stop-summary] Failed: $errMsg"
    exit 0
}

exit 0
