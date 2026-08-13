[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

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
if ($null -eq $toolInput) {
    exit 0
}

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
    if (-not ($filePath -match '\.tsx$')) { continue }

    if ([System.IO.Path]::IsPathRooted($filePath)) {
        $absolutePath = $filePath
    } else {
        $absolutePath = Join-Path $projectRoot $filePath
    }

    if (-not (Test-Path -LiteralPath $absolutePath)) { continue }
    if (-not $absolutePath.StartsWith($projectRootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) { continue }

    $content = Get-Content -LiteralPath $absolutePath -Raw -Encoding utf8
    if ($null -eq $content) { continue }

    $originalContent = $content
    $fixed = $false

    # Rule 1: Find `.map((arg) => (` (and other array methods) with implicit return.
    # Pattern: `<anything>.<method>((<args>) => (<jsx>))` should become `<anything>.<method>((<args>) => { return (<jsx>); })`.
    $pattern = '\.(map|filter|flatMap|find|findIndex|some|every|reduce|reduceRight)\s*\(\s*\(([^)]*)\)\s*=>\s*\('

    $matches_found = [regex]::Matches($content, $pattern)
    if ($matches_found.Count -gt 0) {
        [Console]::Error.WriteLine("[code-format-hook] Found $($matches_found.Count) Rule 1 candidate(s) in $absolutePath")
    }

    # Process matches from end to start so positions remain valid.
    for ($idx = $matches_found.Count - 1; $idx -ge 0; $idx--) {
        $m = $matches_found[$idx]
        $method = $m.Groups[1].Value
        $argList = $m.Groups[2].Value
        $arrowOpenPos = $m.Index + $m.Length - 1  # position of the `(` after `=>`

        # Find matching `)` for arrow's `(` using balanced paren scan.
        $depth = 0
        $j = $arrowOpenPos
        $arrowClosePos = -1
        while ($j -lt $content.Length) {
            $ch = $content[$j]
            if ($ch -eq '(') { $depth++ }
            elseif ($ch -eq ')') {
                $depth--
                if ($depth -eq 0) { $arrowClosePos = $j; break }
            }
            $j++
        }
        if ($arrowClosePos -lt 0) { continue }

        # Find method call's opening `(` by scanning backward from arrowOpenPos.
        $depth = 1
        $k = $arrowOpenPos - 1
        $methodOpenPos = -1
        while ($k -ge 0) {
            $ch = $content[$k]
            if ($ch -eq ')') { $depth++ }
            elseif ($ch -eq '(') {
                $depth--
                if ($depth -eq 0) { $methodOpenPos = $k; break }
            }
            $k--
        }
        if ($methodOpenPos -lt 0) { continue }

        # Extract slices.
        $before = $content.Substring(0, $methodOpenPos)         # everything before `<method>(`
        $methodCall = $content.Substring($methodOpenPos, $arrowOpenPos - $methodOpenPos)  # `<method>((<args>) => `
        $jsxBody = $content.Substring($arrowOpenPos + 1, $arrowClosePos - $arrowOpenPos - 1)
        $after = $content.Substring($arrowClosePos + 1)          # include `.map(` close paren

        # Build replacement: keep `<method>((<args>) => ` then add `{ return (` + jsx + `); }`.
        # The first `(` in $methodCall is the method's opening paren.
        $replacement = $before + $methodCall + '{' + [Environment]::NewLine + '  return (' + $jsxBody + ');' + [Environment]::NewLine + '}' + $after

        $content = $replacement
        $fixed = $true
    }

    if ($fixed -and $content -ne $originalContent) {
        Set-Content -LiteralPath $absolutePath -Value $content -Encoding utf8 -NoNewline
        [Console]::Error.WriteLine("[code-format-hook] Rule 1 fixed in $absolutePath")
    }
}

exit 0