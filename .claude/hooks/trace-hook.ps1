# Trace version of the hook to capture AI invocation details.
$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$worktreeRoot = (Resolve-Path (Join-Path $scriptDir '..\..')).Path
$gitRoot = & git -C $worktreeRoot rev-parse --show-toplevel 2>&1
$gitRoot = $gitRoot.Trim()

$status = & git -C $gitRoot status --porcelain 2>&1
Write-Host "STATUS:`n$status"
if ([string]::IsNullOrWhiteSpace($status)) { Write-Host 'nothing to do'; exit 0 }

$LASTEXITCODE = 0
& git -C $gitRoot -c core.autocrlf=false add -A 1>$null 2>&1
Write-Host "after add: LASTEXITCODE=$LASTEXITCODE"

$stat = & git -C $gitRoot diff --cached --stat 2>&1
$fullDiff = & git -C $gitRoot diff --cached 2>&1
Write-Host "STAT:`n$stat"
Write-Host "DIFF BYTES: $($fullDiff.Length)"

$tmpDir = Join-Path $env:TEMP "claude-auto-commit"
if (-not (Test-Path $tmpDir)) { New-Item -ItemType Directory -Path $tmpDir | Out-Null }
$tmpPrompt = Join-Path $tmpDir ("prompt-" + [Guid]::NewGuid().ToString('N') + ".txt")
$systemFile = "You write git commit messages in Conventional Commits format. Output ONLY the commit message text, no markdown fences, no preamble, no explanation. First line must look like: type(scope): subject. Allowed types: feat, fix, refactor, docs, style, test, chore, perf, build, ci. Subject is imperative mood, lowercase, no trailing period, max 72 chars. Optional body lines after a blank line.`n`nUse ONLY the diff below to compose the message. Do not invent context.`n`nFiles changed:`n$stat`n`nFull diff:`n$fullDiff"
[System.IO.File]::WriteAllText($tmpPrompt, $systemFile, [System.Text.Encoding]::UTF8)
Write-Host "PROMPT FILE: $tmpPrompt"

$claudeArgs = @(
    '-p'
    '--output-format', 'text'
    '--system-prompt-file', $tmpPrompt
    'Generate a Conventional Commits message for the diff in your system prompt.'
)

$tmpOut = Join-Path $tmpDir ("out-" + [Guid]::NewGuid().ToString('N') + ".txt")
$tmpErr = Join-Path $tmpDir ("err-" + [Guid]::NewGuid().ToString('N') + ".txt")

Write-Host "ARGS: $($claudeArgs -join ' | ')"
Write-Host "OUT: $tmpOut"
Write-Host "ERR: $tmpErr"

$proc = Start-Process -FilePath 'claude' -ArgumentList $claudeArgs -NoNewWindow -RedirectStandardOutput $tmpOut -RedirectStandardError $tmpErr -PassThru
$exited = $proc.WaitForExit(60000)
Write-Host "EXITED: $exited CODE: $($proc.ExitCode)"
Write-Host "--- STDOUT ---"
if (Test-Path $tmpOut) { Get-Content $tmpOut -Raw } else { Write-Host '(no file)' }
Write-Host "--- STDERR ---"
if (Test-Path $tmpErr) { Get-Content $tmpErr -Raw } else { Write-Host '(no file)' }

# Show what the validator would extract
$rawOut = ''
if (Test-Path $tmpOut) { $rawOut = (Get-Content -LiteralPath $tmpOut -Raw -ErrorAction SilentlyContinue) }
$cleaned = ($rawOut -replace '```[a-z]*', '' -replace '```', '').Trim()
$subject = ($cleaned -split "`r?`n" | Where-Object { $_.Trim() -ne '' } | Select-Object -First 1).Trim()
Write-Host "EXTRACTED SUBJECT: '$subject' (len=$($subject.Length))"
Write-Host "VALIDATION: subject-nonempty=$([bool]$subject) le200=$($subject.Length -le 200)"

# Cleanup
Remove-Item -Force -ErrorAction SilentlyContinue $tmpPrompt, $tmpOut, $tmpErr