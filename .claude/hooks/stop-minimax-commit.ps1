# .claude/hooks/stop-minimax-commit.ps1
#
# Stop hook: when there are pending git changes, generate a Conventional Commits
# message via MiniMax API and auto-commit immediately. No user action needed.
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
    $logPath = "$env:TEMP\stop-minimax-commit.log"
    try { Out-File -FilePath $logPath -Append -Encoding UTF8 -InputObject $line -ErrorAction Stop } catch {}
}

$repoRoot = (& git rev-parse --show-toplevel 2>&1 | Out-String).Trim()
if ([string]::IsNullOrWhiteSpace($repoRoot) -or $repoRoot -like "fatal:*") {
    Write-HookLog "SKIP" "not in a git repo"
    exit 0
}

$status = (& git -C $repoRoot status --porcelain 2>&1 | Out-String)
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"))) {
    Write-HookLog "SKIP" "MINIMAX_API_KEY not set"
    Write-HookMsg "[minimax-commit] Skipped: MINIMAX_API_KEY not set"
    exit 0
}

# Get diff for context (captured, never echoed)
$diffUnstaged = (& git -C $repoRoot diff 2>&1 | Out-String)
$diffStaged = (& git -C $repoRoot diff --cached 2>&1 | Out-String)
$diffAll = if ($diffStaged.Trim()) { "STAGED:`n$diffStaged`n`nUNSTAGED:`n$diffUnstaged" } else { "UNSTAGED:`n$diffUnstaged" }

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$body = @{
    model     = "MiniMax-M3"
    messages  = @(@{
        role    = "user"
        content = "Write a concise Conventional Commits commit message (max 72 chars, imperative mood, no trailing period, format: type(scope): description) for this diff. Only output the message, nothing else: `n`n$diffAll"
    })
    max_tokens = 500
} | ConvertTo-Json -Depth 5 -Compress

try {
    $raw = Invoke-WebRequest -Uri "https://api.minimax.io/anthropic/v1/messages" `
        -Method Post `
        -Headers @{ "x-api-key" = [Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"); "Content-Type" = "application/json" } `
        -Body $body `
        -TimeoutSec 30 `
        -UseBasicParsing

    $resp = $raw.Content | ConvertFrom-Json
    $textObj = $resp.content | Where-Object { $_.type -eq 'text' } | Select-Object -First 1

    if ($textObj) {
        $msg = $textObj.text.Trim()
        $msg = $msg.Trim('"', "'", " ", "`n", "`r")

        if ([string]::IsNullOrWhiteSpace($msg)) {
            $failText = "[minimax-commit] Failed: empty message from API"
            Write-HookLog "FAIL" $failText
            Write-HookMsg $failText
        } else {
            # Truncate to 72 chars if needed
            $truncated = $false
            if ($msg.Length -gt 72) {
                $msg = $msg.Substring(0, 72)
                $truncated = $true
            }
            Push-Location $repoRoot
            $addOutput = (& git add -A 2>&1 | Out-String)
            $commitOutput = (& git commit -m $msg 2>&1 | Out-String)
            $exitCode = $LASTEXITCODE
            Pop-Location

            if ($exitCode -eq 0) {
                $commitHash = (& git -C $repoRoot rev-parse --short HEAD 2>&1 | Out-String).Trim()
                $suffix = if ($truncated) { " (truncated)" } else { "" }
                $successText = "[minimax-commit] COMMITTED$suffix -> $commitHash $msg"
                Write-HookLog "SUCCESS" $successText
                Write-HookMsg $successText
            } else {
                $failText = "[minimax-commit] FAILED: git commit exited $exitCode`n$commitOutput"
                Write-HookLog "FAIL" $failText
                Write-HookMsg $failText
            }
        }
    } else {
        $failText = "[minimax-commit] Failed: no text in API response"
        Write-HookLog "FAIL" $failText
        Write-HookMsg $failText
    }
} catch {
    $errMsg = $_.Exception.Message
    $failText = "[minimax-commit] Failed: $errMsg"
    Write-HookLog "ERROR" $failText
    Write-HookMsg $failText
}

exit 0