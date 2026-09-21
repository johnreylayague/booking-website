[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    Write-Output '{}'
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    [Console]::Error.WriteLine("[lint-hook] Unable to parse PostToolUse payload: $($_.Exception.Message)")
    Write-Output '{}'
    exit 0
}

$toolCall = $payload.toolCall
if ($null -eq $toolCall -or $null -eq $toolCall.args) {
    Write-Output '{}'
    exit 0
}

$args = $toolCall.args
$filePaths = New-Object System.Collections.Generic.List[string]

if (-not [string]::IsNullOrWhiteSpace([string]$args.TargetFile)) {
    $filePaths.Add([string]$args.TargetFile)
}
if (-not [string]::IsNullOrWhiteSpace([string]$args.file_path)) {
    $filePaths.Add([string]$args.file_path)
}
if (-not [string]::IsNullOrWhiteSpace([string]$args.filePath)) {
    $filePaths.Add([string]$args.filePath)
}

if ($null -ne $args.edits) {
    foreach ($edit in @($args.edits)) {
        if (-not [string]::IsNullOrWhiteSpace([string]$edit.TargetFile)) {
            $filePaths.Add([string]$edit.TargetFile)
        } elseif (-not [string]::IsNullOrWhiteSpace([string]$edit.file_path)) {
            $filePaths.Add([string]$edit.file_path)
        }
    }
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$projectRootPrefix = $projectRoot.TrimEnd('\') + '\'

$relativeFiles = New-Object System.Collections.Generic.List[string]
$seenFiles = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

foreach ($filePath in $filePaths) {
    if ([string]::IsNullOrWhiteSpace($filePath)) {
        continue
    }

    if ([System.IO.Path]::IsPathRooted($filePath)) {
        $candidatePath = $filePath
    } else {
        $candidatePath = Join-Path $projectRoot $filePath
    }

    try {
        $absolutePath = (Resolve-Path -LiteralPath $candidatePath -ErrorAction Stop).Path
    } catch {
        continue
    }

    if (-not (Test-Path -LiteralPath $absolutePath -PathType Leaf)) {
        continue
    }

    if (-not $absolutePath.StartsWith($projectRootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        continue
    }

    $relativePath = $absolutePath.Substring($projectRoot.TrimEnd('\').Length).TrimStart('\', '/')
    if ($relativePath -notmatch '(?i)\.(ts|tsx|js|jsx)$') {
        continue
    }

    $normalizedRelativePath = $relativePath.Replace('\', '/')
    if ($normalizedRelativePath -match '^(?i)(?:\.next|node_modules)(?:/|$)') {
        continue
    }

    if ($seenFiles.Add($normalizedRelativePath)) {
        $relativeFiles.Add($normalizedRelativePath)
    }
}

if ($relativeFiles.Count -eq 0) {
    Write-Output '{}'
    exit 0
}

$exitCode = 0

Push-Location -LiteralPath $projectRoot
try {
    $output = & npm.cmd exec --no -- eslint --no-warn-ignored $relativeFiles 2>&1 | Out-String
    $exitCode = $LASTEXITCODE
} catch {
    [Console]::Error.WriteLine("[lint-hook] Failed to run ESLint: $($_.Exception.Message)")
    $exitCode = 1
} finally {
    Pop-Location
}

if ($exitCode -ne 0) {
    if (-not [string]::IsNullOrWhiteSpace($output)) {
        [Console]::Error.WriteLine("[lint-hook] ESLint found issues in changed file(s):`n$output")
    } else {
        [Console]::Error.WriteLine("[lint-hook] ESLint exited with code $exitCode for changed file(s).")
    }
}

Write-Output '{}'
exit 0
