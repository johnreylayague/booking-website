[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# Read JSON payload from stdin (sent by Antigravity engine)
$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    Write-Output '{}'
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    [Console]::Error.WriteLine("[typecheck-hook] Unable to parse PostToolUse payload: $($_.Exception.Message)")
    Write-Output '{}'
    exit 0
}

# Antigravity passes tool details under toolCall (camelCase)
$toolCall = $payload.toolCall
if ($null -eq $toolCall -or $null -eq $toolCall.args) {
    Write-Output '{}'
    exit 0
}

$args = $toolCall.args

# Extract candidate file paths based on Antigravity tool schema
$filePaths = @()

# 1. replace_file_content / view_file / write_to_file: TargetFile
if (-not [string]::IsNullOrWhiteSpace([string]$args.TargetFile)) {
    $filePaths += [string]$args.TargetFile
}

# 2. Alternative file properties (file_path, filePath, TargetPath, etc.)
if (-not [string]::IsNullOrWhiteSpace([string]$args.file_path)) {
    $filePaths += [string]$args.file_path
}
if (-not [string]::IsNullOrWhiteSpace([string]$args.filePath)) {
    $filePaths += [string]$args.filePath
}

# 3. Handle multiple edits array if present
if ($null -ne $args.edits) {
    foreach ($edit in @($args.edits)) {
        if (-not [string]::IsNullOrWhiteSpace([string]$edit.TargetFile)) {
            $filePaths += [string]$edit.TargetFile
        } elseif (-not [string]::IsNullOrWhiteSpace([string]$edit.file_path)) {
            $filePaths += [string]$edit.file_path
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
    if ($relativePath -notmatch '(?i)\.(ts|tsx)$') {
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

$nextEnvPath = Join-Path $projectRoot 'next-env.d.ts'
if (Test-Path -LiteralPath $nextEnvPath -PathType Leaf) {
    if ($seenFiles.Add('next-env.d.ts')) {
        $relativeFiles.Insert(0, 'next-env.d.ts')
    }
}

$tempConfigName = ".agy-hook-tsconfig-$PID-$([Guid]::NewGuid().ToString('N')).json"
$tempConfigPath = Join-Path $projectRoot $tempConfigName
$exitCode = 0

try {
    $derivedConfig = @{
        extends = './tsconfig.json'
        include = @($relativeFiles)
    }
    $derivedConfig | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $tempConfigPath -Encoding UTF8

    Push-Location -LiteralPath $projectRoot
    try {
        $output = & npm.cmd exec --no -- tsc --noEmit --pretty false --incremental false --project $tempConfigPath 2>&1 | Out-String
        $exitCode = $LASTEXITCODE
    } finally {
        Pop-Location
    }

    if ($exitCode -ne 0 -and -not [string]::IsNullOrWhiteSpace($output)) {
        [Console]::Error.WriteLine("[typecheck-hook] TypeScript found issues in changed file(s):`n$output")
    }
} catch {
    [Console]::Error.WriteLine("[typecheck-hook] Failed to run TypeScript check: $($_.Exception.Message)")
} finally {
    Remove-Item -LiteralPath $tempConfigPath -Force -ErrorAction SilentlyContinue
}

# PostToolUse hooks expect a valid JSON on stdout
Write-Output '{}'
exit 0
