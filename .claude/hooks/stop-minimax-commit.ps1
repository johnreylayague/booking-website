# # .claude/hooks/stop-minimax-commit.ps1
# #
# # Stop hook: when there are pending git changes, generate a Conventional Commits
# # message via MiniMax API and auto-commit immediately. No user action needed.

# Stop hooks: stdout JSON with decision=block surfaces the reason in the UI.
# This is the ONLY way to display a message from a Stop hook in Claude Code.
function Write-HookMsg($text) {
    $json = @{ decision = "block"; reason = $text } | ConvertTo-Json -Depth 2 -Compress
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
    exit 0
}

$repoRoot = (& git rev-parse --show-toplevel 2>$null)
if (-not $repoRoot) { Write-HookMsg "[minimax-commit] Skipped: not in a git repo" }

$status = (& git -C $repoRoot status --porcelain 2>$null) -join ''
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"))) {
    Write-HookMsg "[minimax-commit] Skipped: MINIMAX_API_KEY not set"
}

# Get diff for context
$diffUnstaged = & git -C $repoRoot diff 2>$null
$diffStaged = & git -C $repoRoot diff --cached 2>$null
$diffAll = if ($diffStaged) { "STAGED:`n$diffStaged`n`nUNSTAGED:`n$diffUnstaged" } else { "UNSTAGED:`n$diffUnstaged" }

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

        if (-not [string]::IsNullOrWhiteSpace($msg) -and $msg.Length -le 72) {
            Push-Location $repoRoot
            & git add -A
            & git commit -m $msg
            Pop-Location

            $commitHash = (& git -C $repoRoot rev-parse --short HEAD 2>$null)

            Write-HookMsg "[minimax-commit] COMMITTED -> $commitHash $msg"
        } else {
            Write-HookMsg "[minimax-commit] Skipped: message empty or >72 chars ('$msg')"
        }
    } else {
        Write-HookMsg "[minimax-commit] Failed: no text in API response"
    }
} catch {
    Write-HookMsg "[minimax-commit] Failed: $($_.Exception.Message)"
}
