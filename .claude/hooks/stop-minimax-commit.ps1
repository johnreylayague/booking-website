# # .claude/hooks/stop-minimax-commit.ps1
# #
# # Stop hook: when there are pending git changes, generate a Conventional Commits
# # message via MiniMax API and auto-commit immediately. No user action needed.

$repoRoot = (& git rev-parse --show-toplevel 2>$null)
if (-not $repoRoot) { exit 0 }

$status = (& git -C $repoRoot status --porcelain 2>$null) -join ''
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("MINIMAX_API_KEY", "User"))) {
    exit 0
}

# Get diff for context
$diffUnstaged = & git -C $repoRoot diff 2>$null
$diffStaged = & git -C $repoRoot diff --cached 2>$null
$diffAll = if ($diffStaged) { "STAGED:`n$diffStaged`n`nUNSTAGED:`n$diffUnstaged" } else { "UNSTAGED:`n$diffUnstaged" }

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$body = @{
    model     = "MiniMax-M2.1"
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

            # Capture commit info immediately after commit lands
            $commitHash = (& git -C $repoRoot rev-parse --short HEAD 2>$null)
            $commitFull = (& git -C $repoRoot log -1 --pretty=%B 2>$null)

            $banner = "========================================`n  [minimax-commit] COMMITTED`n  -> $commitHash $msg`n========================================"

            [Console]::Out.WriteLine($banner)
            [Console]::Error.WriteLine($banner)

            # Persist last-commit status file so user can `cat` anytime
            $statusDir = Join-Path $repoRoot ".claude"
            if (-not (Test-Path $statusDir)) { New-Item -ItemType Directory -Path $statusDir -Force | Out-Null }
            $statusFile = Join-Path $statusDir ".last-commit.txt"
            $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
            @"
# Last commit (auto-written by stop-minimax-commit hook)
# $timestamp
hash:    $commitHash
message: $msg

$commitFull
"@ | Set-Content -Path $statusFile -Encoding utf8

            # Try Windows toast (BurntToast) -> fall back to msg.exe
            $toasted = $false
            try {
                if (Get-Module -ListAvailable -Name BurntToast) {
                    $toastSplat = @{
                        Text = @("$msg", "Commit $commitHash")
                    }
                    try {
                        New-BurntToastNotification @toastSplat -ErrorAction Stop | Out-Null
                        $toasted = $true
                    } catch {}
                }
            } catch {}

            if (-not $toasted) {
                try {
                    & msg.exe * /TIME:5 "minimax-commit: $commitHash $msg" 2>$null | Out-Null
                } catch {}
            }
        } else {
            [Console]::Out.WriteLine("[minimax-commit] Skipped: message empty or >72 chars ('$msg')")
            [Console]::Error.WriteLine("[minimax-commit] Skipped: message empty or >72 chars ('$msg')")
        }
    } else {
        [Console]::Out.WriteLine("[minimax-commit] Failed: no text in API response")
        [Console]::Error.WriteLine("[minimax-commit] Failed: no text in API response")
    }
} catch {
    [Console]::Out.WriteLine("[minimax-commit] Failed: $($_.Exception.Message)")
    [Console]::Error.WriteLine("[minimax-commit] Failed: $($_.Exception.Message)")
}

exit 0
