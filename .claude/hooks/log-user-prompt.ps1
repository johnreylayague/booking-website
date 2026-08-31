# log-user-prompt.ps1
#
# UserPromptSubmit hook: append every submitted user prompt to
# .claude/prompts.log so the user has a local history of what they typed.
#
# Format: one line per prompt.
#   [YYYY-MM-DD HH:MM:SS] <prompt text>
#
# Failures here must not block the prompt from being submitted — wrap work
# in try/catch and always exit 0.

$ErrorActionPreference = 'Stop'

try {
    $inputJson = [Console]::In.ReadToEnd()
    $prompt = $null
    $sessionId = $null

    if (-not [string]::IsNullOrWhiteSpace($inputJson)) {
        $payload = $inputJson | ConvertFrom-Json
        if ($payload.PSObject.Properties['prompt']) {
            $prompt = [string]$payload.prompt
        }
        if ($payload.PSObject.Properties['session_id']) {
            $sessionId = [string]$payload.session_id
        }
    }

    if ([string]::IsNullOrEmpty($prompt)) { exit 0 }

    # Project root = current working directory when Claude Code runs the hook.
    $logPath = Join-Path (Get-Location) '.claude/prompts.log'
    $logDir = Split-Path -Parent $logPath
    if (-not (Test-Path $logDir)) {
        New-Item -ItemType Directory -Path $logDir -Force | Out-Null
    }

    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    # Collapse newlines so each prompt stays on one log line.
    $oneLine = ($prompt -replace "`r`n|`n|`r", ' ').TrimEnd()
    $sessionTag = if ($sessionId) { " [session:$sessionId]" } else { '' }
    $line = "[$timestamp]$sessionTag $oneLine"

    Add-Content -Path $logPath -Value $line -Encoding utf8
} catch {
    # Swallow errors — logging must never break Claude Code.
}

exit 0