[CmdletBinding()]
param()

$ErrorActionPreference = 'Continue'

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    exit 0
}

$toolInput = $payload.tool_input
if ($null -eq $toolInput) { exit 0 }

# Collect every file path mentioned in the tool input.
$filePaths = New-Object System.Collections.Generic.List[string]

if (-not [string]::IsNullOrWhiteSpace([string]$toolInput.file_path)) {
    $filePaths.Add([string]$toolInput.file_path)
}

if ($null -ne $toolInput.edits) {
    foreach ($edit in @($toolInput.edits)) {
        if (-not [string]::IsNullOrWhiteSpace([string]$edit.file_path)) {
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

    # Skip binary and obviously-non-format targets so we don't burn time on assets.
    $ext = [System.IO.Path]::GetExtension($absolutePath).ToLowerInvariant()
    if ([string]::IsNullOrEmpty($ext)) { continue }
    if ($ext -in @('.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.bmp',
                   '.pdf', '.zip', '.tar', '.gz', '.7z', '.rar',
                   '.mp4', '.mov', '.webm', '.mp3', '.wav', '.ogg',
                   '.woff', '.woff2', '.ttf', '.eot', '.otf',
                   '.exe', '.dll', '.so', '.dylib', '.bin',
                   '.env', '.lock')) { continue }

    # Run prettier on the file. Prefer the locally installed binary; fall back to npx.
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

exit 0