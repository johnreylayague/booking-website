[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# Stop hook for the Explore-First prompt.
#
# When the assistant finishes a turn, this script checks whether the response
# lied about the run:
#   1. If the response claims `known-errors: <N> added`, the actual count of
#      entries appended to docs/memory/known-errors.md during this run must match.
#   2. If the response claims `known-errors: none`, the log must not have been
#      modified since the last verified state.
#
# Design choice: on mismatch, the script emits a structured warning via stderr.
# It does NOT block the stop. A Stop hook that hard-blocks on a rule mismatch
# can wedge every turn in the session if it ever misfires, which is worse than
# a missing check. Detection > prevention.

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    [Console]::Error.WriteLine("[prompt-report-verify] Unable to parse Stop payload: $($_.Exception.Message)")
    exit 0
}

# Locate the assistant's final text from the transcript.
$transcriptPath = $payload.transcript_path
if (-not $transcriptPath -or -not (Test-Path -LiteralPath $transcriptPath)) {
    exit 0
}

$lastAssistantText = $null
try {
    $lines = @(Get-Content -LiteralPath $transcriptPath -Tail 100 -ErrorAction Stop)
    foreach ($line in $lines) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        $entry = $null
        try { $entry = $line | ConvertFrom-Json } catch { continue }

        $isAssistant = $false
        if ($entry.PSObject.Properties['role']) { $isAssistant = $entry.role -eq 'assistant' }
        if (-not $isAssistant -and $entry.PSObject.Properties['type']) { $isAssistant = $entry.type -eq 'assistant' }
        if (-not $isAssistant) { continue }

        $content = $null
        if ($entry.PSObject.Properties['content']) { $content = $entry.content }
        elseif ($entry.PSObject.Properties['message'] -and $entry.message.PSObject.Properties['content']) {
            $content = $entry.message.content
        }
        if ($null -eq $content) { continue }

        $text = $null
        if ($content -is [array]) {
            $pieces = @()
            foreach ($block in $content) {
                if ($block.PSObject.Properties['type'] -and $block.type -eq 'text' -and $block.PSObject.Properties['text']) {
                    $pieces += [string]$block.text
                }
            }
            $text = $pieces -join "`n"
        } else {
            $text = [string]$content
        }
        if ($text) { $lastAssistantText = $text }
    }
} catch {
    [Console]::Error.WriteLine("[prompt-report-verify] Failed to read transcript: $($_.Exception.Message)")
    exit 0
}

if ([string]::IsNullOrWhiteSpace($lastAssistantText)) {
    exit 0
}

# Extract the known-errors line. Match either "known-errors: N added" or "known-errors: none".
$match = [regex]::Match($lastAssistantText, '(?m)^\s*known-errors:\s*(\d+|none)\s*(?:added)?\s*$')
if (-not $match.Success) {
    # No claim was made — rule does not apply. Allow.
    exit 0
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$logPath = Join-Path $projectRoot 'docs/memory/known-errors.md'

if (-not (Test-Path -LiteralPath $logPath -PathType Leaf)) {
    [Console]::Error.WriteLine("[prompt-report-verify] known-errors log not found at $logPath")
    exit 0
}

# Count entries added since the last commit. We use git diff to identify
# entries that did not exist at HEAD. This is more precise than counting
# all entries in the file.
$addedCount = 0
try {
    $gitRoot = & git -C $projectRoot rev-parse --show-toplevel 2>&1
    if ($LASTEXITCODE -eq 0) {
        $gitRoot = $gitRoot.Trim()
        $relLog = 'docs/memory/known-errors.md'
        # git diff --unified=0 prints lines starting with + for additions. Use -- to limit to the file.
        $diffOutput = & git -C $gitRoot diff --unified=0 -- "$relLog" 2>&1
        if ($LASTEXITCODE -eq 0) {
            $entryPattern = '^##\s+\S+'  # a new error entry starts with "## <text>"
            $inHunk = $false
            foreach ($d in $diffOutput) {
                if ($d -match '^diff --') { $inHunk = $false; continue }
                if ($d -match '^@@') { $inHunk = $true; continue }
                if ($inHunk -and $d.StartsWith('+') -and -not $d.StartsWith('+++')) {
                    if ($d.Substring(1) -match $entryPattern) {
                        $addedCount++
                    }
                }
            }
        }
    }
} catch {
    [Console]::Error.WriteLine("[prompt-report-verify] git diff failed: $($_.Exception.Message)")
    exit 0
}

$claimed = $match.Groups[1].Value
if ($claimed -eq 'none') {
    if ($addedCount -gt 0) {
        [Console]::Error.WriteLine("[prompt-report-verify] MISMATCH: response claimed known-errors: none but $addedCount new entries were appended to $logPath")
    }
} else {
    $claimedInt = [int]$claimed
    if ($claimedInt -ne $addedCount) {
        [Console]::Error.WriteLine("[prompt-report-verify] MISMATCH: response claimed known-errors: $claimedInt added but git diff shows $addedCount new entries in $logPath")
    }
}

# Always allow the stop. This hook is detection-only.
exit 0
