[CmdletBinding()]
param()

$ErrorActionPreference = 'Continue'

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    Write-Output '{}'
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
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

foreach ($filePath in $filePaths) {
    if ([string]::IsNullOrWhiteSpace($filePath)) { continue }

    if ([System.IO.Path]::IsPathRooted($filePath)) {
        $absolutePath = $filePath
    } else {
        $absolutePath = Join-Path $projectRoot $filePath
    }

    if (-not (Test-Path -LiteralPath $absolutePath)) { continue }
    if (-not $absolutePath.StartsWith($projectRootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) { continue }

    $ext = [System.IO.Path]::GetExtension($absolutePath).ToLowerInvariant()
    if ([string]::IsNullOrEmpty($ext)) { continue }
    if ($ext -in @('.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.bmp',
                   '.pdf', '.zip', '.tar', '.gz', '.7z', '.rar',
                   '.mp4', '.mov', '.webm', '.mp3', '.wav', '.ogg',
                   '.woff', '.woff2', '.ttf', '.eot', '.otf',
                   '.exe', '.dll', '.so', '.dylib', '.bin',
                   '.env', '.lock')) { continue }

    $prettierBin = Join-Path $projectRoot 'node_modules\.bin\prettier.cmd'
    if (Test-Path -LiteralPath $prettierBin) {
        & $prettierBin --write $absolutePath 2>&1 | Out-Null
    } else {
        & npx --no-install prettier --write $absolutePath 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) {
            & npx prettier --write $absolutePath 2>&1 | Out-Null
        }
    }
}

Write-Output '{}'
exit 0
