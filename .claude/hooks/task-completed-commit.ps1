[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# TaskCompleted hook: stages and commits all working-tree changes on task completion.
# Fires after TaskUpdate sets a task to "completed".
# Per user decision: always attempts commit; git reports "nothing to commit" when tree is clean.

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    [Console]::Error.WriteLine("[task-completed-commit] Unable to parse TaskCompleted payload: $($_.Exception.Message)")
    exit 0
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

Push-Location -LiteralPath $projectRoot
try {
    $addOutput = & git add -A 2>&1 | Out-String
    $addExitCode = $LASTEXITCODE

    if ($addExitCode -ne 0) {
        [Console]::Error.WriteLine("[task-completed-commit] git add -A failed with exit code $addExitCode`:$addOutput")
        exit $addExitCode
    }

    $commitOutput = & git commit -m "task done" 2>&1 | Out-String
    $commitExitCode = $LASTEXITCODE

    if ($commitExitCode -ne 0) {
        [Console]::Error.WriteLine("[task-completed-commit] git commit failed with exit code $commitExitCode`:$commitOutput")
        exit $commitExitCode
    }
} finally {
    Pop-Location
}

exit 0
