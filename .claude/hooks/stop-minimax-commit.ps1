# # .claude/hooks/stop-minimax-commit.ps1
# #
# # Stop hook: when there are pending git changes, generate a Conventional Commits
# # message via MiniMax API and auto-commit immediately. No user action needed.
#
# Note: Claude Code does NOT display Stop hook stdout to the user.
# To verify a commit happened, run `git log -1` in your shell.
# All non-essential stdout is captured to keep the script quiet.

$repoRoot = (& git rev-parse --show-toplevel 2>&1 | Out-String).Trim()
if ([string]::IsNullOrWhiteSpace($repoRoot) -or $repoRoot -like "fatal:*") { exit 0 }

$status = (& git -C $repoRoot status --porcelain 2>&1 | Out-String)
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"))) {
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

        if (-not [string]::IsNullOrWhiteSpace($msg) -and $msg.Length -le 72) {
            Push-Location $repoRoot
            $null = (& git add -A 2>&1)
            $null = (& git commit -m $msg 2>&1)
            Pop-Location
        }
    }
} catch {
    # swallow errors silently
}

exit 0
