# stop-auto-commit.ps1
# Stop hook: when Claude stops, commit any pending changes (modified or
# untracked) with an AI-generated conventional-commit message.
#
# Design choice:
#   * Detection is silent when there is nothing to commit (most turns).
#   * On a worktree, $PSScriptRoot is .claude/hooks/, so ..\.. resolves to
#     the worktree root. We then use `git -C <root> ...` so the hook
#     targets the correct repository regardless of CWD.
#   * Co-authored-by trailer is added per project attribution rules.
#   * We never push — commit only. Push remains a manual step.
#   * This script never blocks. A failed git command prints to stderr and
#     exits 0 so the session can stop cleanly even if git is wedged.
#
# AI message generation:
#   * Invoke `claude -p --model haiku` with the staged diff (via a temp
#     file referenced through @file syntax) and a system prompt that asks
#     for Conventional Commits format.
#   * Cap the diff at ~64KB to keep token usage bounded on noisy sessions.
#   * Hard timeout: 45s. If `claude` is slow/fails, fall back to today's
#     static message so no work is lost.
#   * Validate the AI output: non-empty, < 200 chars, first line is a
#     plausible subject. Anything else -> fall back.

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# 1. Resolve the worktree root from this script's location.
$scriptDir = $PSScriptRoot
if ([string]::IsNullOrEmpty($scriptDir)) {
    # PowerShell 5.1 fallback when running via -File from certain contexts.
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
}
$worktreeRoot = (Resolve-Path (Join-Path $scriptDir '..\..')).Path

# 2. Confirm we're inside a git repo.
$gitRoot = & git -C $worktreeRoot rev-parse --show-toplevel 2>&1
if ($LASTEXITCODE -ne 0) { exit 0 }
$gitRoot = $gitRoot.Trim()

# 3. Check for any pending changes (modified, staged, or untracked).
$status = & git -C $gitRoot status --porcelain 2>&1
if ($LASTEXITCODE -ne 0) { exit 0 }
if ([string]::IsNullOrWhiteSpace($status)) { exit 0 }

# 4. Stage all changes. We pass `-c core.autocrlf=false` per-command to
#    suppress the LF/CRLF warning that PowerShell 5.1 surfaces as a
#    non-zero $LASTEXITCODE even on successful operations.
$LASTEXITCODE = 0
& git -C $gitRoot -c core.autocrlf=false add -A 1>$null 2>&1
if ($LASTEXITCODE -ne 0) {
    [Console]::Error.WriteLine("[auto-commit] git add failed (exit $LASTEXITCODE)")
    exit 0
}

# 5. Collect a bounded diff for the AI prompt. The diff is large sessions
#    can balloon; cap at ~64KB to keep the API call cheap and bounded.
$stat = & git -C $gitRoot diff --cached --stat 2>&1
if ($LASTEXITCODE -ne 0) { $stat = '' }

$fullDiff = & git -C $gitRoot diff --cached 2>&1
if ($LASTEXITCODE -ne 0) { $fullDiff = '' }

$maxBytes = 64KB
if ($fullDiff.Length -gt $maxBytes) {
    $truncated = $true
    $fullDiff = $fullDiff.Substring(0, $maxBytes) + "`n`n[diff truncated for length]"
} else {
    $truncated = $false
}

# DEBUG: log what we have
$debugLog = Join-Path $env:TEMP "claude-auto-commit\debug.log"
"diff-bytes=$($fullDiff.Length) stat=[$stat]" | Out-File -FilePath $debugLog -Append -Encoding utf8

# 6. Write the full system prompt (instructions + diff) to a temp file.
#    We use `--system-prompt-file` instead of inline args because:
#      (a) `claude -p` does NOT expand @file references in print mode (the
#          `@/path` is treated as a literal path and refused as out-of-scope).
#      (b) The diff can easily exceed the Windows command-line length cap
#          (~32KB), but reading from a file is unbounded.
$tmpDir = Join-Path $env:TEMP "claude-auto-commit"
if (-not (Test-Path $tmpDir)) { New-Item -ItemType Directory -Path $tmpDir | Out-Null }
$tmpPrompt = Join-Path $tmpDir ("prompt-" + [Guid]::NewGuid().ToString('N') + ".txt")

$systemFile = "You write git commit messages in Conventional Commits format. Output ONLY the commit message text, no markdown fences, no preamble, no explanation. First line must look like: type(scope): subject. Allowed types: feat, fix, refactor, docs, style, test, chore, perf, build, ci. Subject is imperative mood, lowercase, no trailing period, max 72 chars. Optional body lines after a blank line.`n`nUse ONLY the diff below to compose the message. Do not invent context.`n`nFiles changed:`n$stat`n`nFull diff:`n$fullDiff"
[System.IO.File]::WriteAllText($tmpPrompt, $systemFile, [System.Text.Encoding]::UTF8)

# 7. Ask `claude -p` for a Conventional Commits message.
#    Pass arguments as an ARRAY (not a joined string) so PowerShell quotes
#    each element — `Start-Process` with a flat string collapses spaces and
#    garbles multi-word values like `--system-prompt`. We also omit `--model`
#    because this hook runs against whatever default the local `claude` CLI
#    is configured with; the upstream MiniMax provider ignores common
#    aliases (haiku, sonnet, opus) and prints `unrecognized_model`, but still
#    serves the request, so passing one is pure noise.
$claudeArgs = @(
    '-p'
    '--output-format', 'text'
    '--system-prompt-file', $tmpPrompt
    'Generate a Conventional Commits message for the diff in your system prompt.'
)

$tmpOut = Join-Path $tmpDir ("out-" + [Guid]::NewGuid().ToString('N') + ".txt")
$tmpErr = Join-Path $tmpDir ("err-" + [Guid]::NewGuid().ToString('N') + ".txt")

$proc = $null
try {
    $proc = Start-Process -FilePath 'claude' `
                          -ArgumentList $claudeArgs `
                          -NoNewWindow `
                          -RedirectStandardOutput $tmpOut `
                          -RedirectStandardError $tmpErr `
                          -PassThru
    "spawned pid=$($proc.Id)" | Out-File -FilePath $debugLog -Append -Encoding utf8
} catch {
    "spawn failed: $_" | Out-File -FilePath $debugLog -Append -Encoding utf8
    Remove-Item -Force -ErrorAction SilentlyContinue $tmpPrompt, $tmpOut, $tmpErr
    # Fall through to static message below.
}

$aiMessage = $null
if ($null -ne $proc) {
    $exited = $proc.WaitForExit(45000)  # 45s hard timeout
    "exited=$exited code=$($proc.ExitCode)" | Out-File -FilePath $debugLog -Append -Encoding utf8
    if (-not $exited) {
        try { $proc.Kill() } catch {}
        [Console]::Error.WriteLine("[auto-commit] claude timed out; using fallback message")
    } else {
        $rawOut = ''
        if (Test-Path $tmpOut) {
            $rawOut = (Get-Content -LiteralPath $tmpOut -Raw -ErrorAction SilentlyContinue)
        }
        $rawErr = ''
        if (Test-Path $tmpErr) {
            $rawErr = (Get-Content -LiteralPath $tmpErr -Raw -ErrorAction SilentlyContinue)
        }

        # Strip code fences and pick the first non-empty line as the subject.
        $cleaned = ($rawOut -replace '```[a-z]*', '' -replace '```', '').Trim()
        $subject = ($cleaned -split "`r?`n" | Where-Object { $_.Trim() -ne '' } | Select-Object -First 1).Trim()

        if ($subject -and $subject.Length -le 200 -and $subject -notmatch '^(Here is|Sure|OK|Commit message:)') {
            "subject-ok: '$subject'" | Out-File -FilePath $debugLog -Append -Encoding utf8
            $body = ($cleaned -split "`r?`n", 2)[1]
            if ($body) { $body = $body.TrimEnd() }
            if ($body) {
                $aiMessage = "$subject`n`n$body`n`nCo-Authored-By: Claude <noreply@anthropic.com>"
            } else {
                $aiMessage = "$subject`n`nCo-Authored-By: Claude <noreply@anthropic.com>"
            }
        } else {
            "subject-rejected: '$subject' (len=$(if($subject){$subject.Length}else{0}))" | Out-File -FilePath $debugLog -Append -Encoding utf8
            "rawOut=[$rawOut]" | Out-File -FilePath $debugLog -Append -Encoding utf8
            if ($rawErr) {
                [Console]::Error.WriteLine("[auto-commit] claude output rejected; using fallback")
            }
        }
    }
}

Remove-Item -Force -ErrorAction SilentlyContinue $tmpPrompt, $tmpOut, $tmpErr

# 8. Choose the final commit message. Fallback is today's static text.
if (-not $aiMessage) {
    $message = "chore: auto-commit pending changes`n`nCo-Authored-By: Claude <noreply@anthropic.com>"
} else {
    $message = $aiMessage
}
"final-msg: '$message'" | Out-File -FilePath $debugLog -Append -Encoding utf8

# 9. Commit. Same autocrlf guard as `git add` above.
$LASTEXITCODE = 0
& git -C $gitRoot -c core.autocrlf=false commit -m $message 1>$null 2>&1
"post-commit-exit: $LASTEXITCODE" | Out-File -FilePath $debugLog -Append -Encoding utf8
if ($LASTEXITCODE -ne 0) {
    [Console]::Error.WriteLine("[auto-commit] git commit failed (exit $LASTEXITCODE)")
    exit 0
}

exit 0