[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# PreToolUse hook: block any file mutation or shell command that touches
# paths outside the project root (the directory Claude Code was launched
# in). Combined with pre-tool-block-destructive, this enforces a strict
# CRUD boundary.
#
# Input  (stdin JSON): { "tool_name": "Write|Edit|MultiEdit|Bash|PowerShell|Git",
#                        "tool_input": { ... } }
# Output (stdout JSON): { "hookSpecificOutput": { "permissionDecision": "deny",
#                                                 "permissionDecisionReason": "..." } }
# Exits 0 silently when every touched path is inside the project root.

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) { exit 0 }

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    exit 0
}

$toolCall = $payload.toolCall
$toolName = [string]$toolCall.name
$toolInput = $toolCall.args
if ([string]::IsNullOrEmpty($toolName) -or $null -eq $toolInput) { exit 0 }

# 1. Resolve project root from current working directory.
try {
    $projectRoot = (Resolve-Path -LiteralPath (Get-Location).Path -ErrorAction Stop).ProviderPath
} catch {
    exit 0
}
# Normalize: strip trailing separator and uppercase for comparison on Windows.
$projectRootNorm = $projectRoot.TrimEnd([char]'\', [char]'/').ToLowerInvariant()

# 2. Collect candidate paths from the tool call.
$candidates = New-Object System.Collections.Generic.List[object]

# File-mutating tools: path is in tool_input.file_path.
if ($toolName -in @('Write', 'Edit', 'MultiEdit')) {
    $p = $toolInput.file_path
    if ($p) { $candidates.Add([string]$p) }
}

# Shell tools: extract anything that looks like an absolute path from the command.
# Covers Windows (C:\, \\server\share) and POSIX (/foo/bar), optionally quoted.
if ($toolName -in @('Bash', 'PowerShell', 'Git')) {
    $cmd = [string]$toolInput.command
    if (-not [string]::IsNullOrWhiteSpace($cmd)) {
        $pattern = @'
(?<![:/])(?<=^|[\s"'])([A-Za-z]:\\[^\s'"]+|\\\\[^\s'"]+|/(?!/)[^\s'"]+)
'@
        $rx = [regex]$pattern
        foreach ($m in $rx.Matches($cmd)) {
            $candidates.Add($m.Groups[1].Value)
        }
    }
}

if ($candidates.Count -eq 0) { exit 0 }

# 3. Check each candidate against the project root.
foreach ($c in $candidates) {
    # Skip relative paths — they resolve under the project root by construction.
    if (-not [System.IO.Path]::IsPathRooted($c)) { continue }

    try {
        $resolved = [System.IO.Path]::GetFullPath($c)
    } catch {
        continue
    }
    $resolvedNorm = $resolved.TrimEnd([char]'\', [char]'/').ToLowerInvariant()

    # resolved must start with projectRoot (with a path separator after).
    if ($resolvedNorm.Length -lt $projectRootNorm.Length) { $outside = $true }
    elseif ($resolvedNorm.Substring(0, $projectRootNorm.Length) -ne $projectRootNorm) { $outside = $true }
    else {
        # Same prefix — verify the next char is a separator, otherwise this is a
        # sibling directory that just happens to share a prefix (e.g. "proj" vs "proj2").
        $next = if ($resolvedNorm.Length -gt $projectRootNorm.Length) { $resolvedNorm[$projectRootNorm.Length] } else { [char]0 }
        if ($next -ne '\' -and $next -ne '/') { $outside = $true } else { $outside = $false }
    }

    if ($outside) {
        $reason = "BLOCKED by scope-guard: path is outside the project root.`n" +
                  "  Tool:   $toolName`n" +
                  "  Path:   $c`n" +
                  "  Root:   $projectRoot"
        $output = @{
            hookSpecificOutput = @{
                hookEventName             = 'PreToolUse'
                permissionDecision        = 'deny'
                permissionDecisionReason  = $reason
            }
        }
        $output | ConvertTo-Json -Depth 5 -Compress
        exit 0
    }
}

# All paths inside root — allow silently.
exit 0