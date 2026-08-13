<#
.SYNOPSIS
    Creates a new git worktree for the current branch, copies gitignored dev files,
    and runs npm install + prisma generate.

.DESCRIPTION
    Derives the branch name from the current HEAD. Copies .env and .mcp.json
    from the current project root (where the script is invoked from), so a
    child worktree can be provisioned from a parent worktree's dev files.
    Runs npm install + prisma generate in the new worktree.

    FAIL-FAST CONTRACT
    Every step is exit-code checked. The first failure prints a STOP banner to
    stdout, emits a machine-readable marker line, and exits 1 immediately.
    No later step runs. A partially created worktree is LEFT ON DISK for
    inspection (no auto-rollback).

    Marker line format (greppable by callers / agents):
        SETUP_FAILED :: <step> :: <reason>

.EXAMPLE
    powershell -File .claude/scripts/setup-worktree.ps1 -BranchName "20-auth-add-role"
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory, HelpMessage = "Name of the branch to create a worktree for")]
    [string]$BranchName
)

$ErrorActionPreference = "Stop"

# Tracks whether a worktree directory was created, so the failure banner can
# tell the user what state was left behind.
$script:WorktreePath = $null
$script:WorktreeCreated = $false

# --- Failure handler --------------------------------------------------------
# Single exit point for every error. Writes to STDOUT (not stderr) on purpose:
# when this script is invoked as `powershell -File ...` from another shell or
# an agent harness, PS 5.1 wraps inner-script stderr in NativeCommandError
# records, which splits and mangles the banner. Stdout survives intact.
function Stop-Setup {
    param(
        [Parameter(Mandatory)][string]$Step,
        [Parameter(Mandatory)][string]$Reason,
        [string]$Detail
    )

    $state = if ($script:WorktreeCreated) {
        "worktree left at $script:WorktreePath (NOT removed)"
    } else {
        "no worktree was created; nothing to clean up"
    }

    $line = '=' * 64

    Write-Host ""
    Write-Host $line -ForegroundColor Red
    Write-Host "  SETUP FAILED - DO NOT PROCEED" -ForegroundColor Red
    Write-Host $line -ForegroundColor Red
    Write-Host " Step   : $Step"    -ForegroundColor Red
    Write-Host " Reason : $Reason"  -ForegroundColor Red
    if ($Detail) {
        $trimmed = ($Detail -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -Last 10) -join "`n          "
        Write-Host " Detail : $trimmed" -ForegroundColor Red
    }
    Write-Host " State  : $state"   -ForegroundColor Red
    Write-Host " Action : fix the cause, remove the worktree, then re-run." -ForegroundColor Red
    Write-Host $line -ForegroundColor Red
    Write-Host "SETUP_FAILED :: $Step :: $Reason"
    Write-Host ""

    exit 1
}

# --- Native output flattener ------------------------------------------------
# `native.exe 2>&1` emits stderr lines as ErrorRecord objects. Rendering those
# normally produces PowerShell's noisy "At line:N char:N / CategoryInfo /
# FullyQualifiedErrorId : NativeCommandError" block around a one-line message.
# This strips that wrapper and returns just the underlying text.
function Format-NativeLine {
    param([Parameter(Mandatory, ValueFromPipeline)]$Item)
    if ($Item -is [System.Management.Automation.ErrorRecord]) {
        return $Item.Exception.Message
    }
    return [string]$Item
}

# --- Native command runner --------------------------------------------------
# PS 5.1 quirk: with $ErrorActionPreference='Stop', a native exe writing ANY
# stderr raises a terminating NativeCommandError even when it exits 0. That is
# why the old code wrapped git in a swallow-everything try/catch - which also
# threw away the real error text. Here we drop to 'Continue' for the duration
# of the call (function-scoped, does not leak), capture combined output, and
# judge success purely by $LASTEXITCODE.
function Invoke-Native {
    param(
        [Parameter(Mandatory)][string]$Step,
        [Parameter(Mandatory)][scriptblock]$Cmd,
        [switch]$PassThruOutput,   # echo output live instead of capturing quietly
        [switch]$AllowFailure      # return exit code instead of stopping
    )

    $ErrorActionPreference = 'Continue'
    $global:LASTEXITCODE = 0

    if ($PassThruOutput) {
        & $Cmd 2>&1 | ForEach-Object { Write-Host (Format-NativeLine $_) }
        $output = ''
    } else {
        # Do NOT pipe to Out-String: it renders ErrorRecords with PowerShell's
        # full "At line:N char:N / CategoryInfo / FullyQualifiedErrorId" block,
        # burying the actual stderr text. Flatten each record to its raw message.
        $output = ((& $Cmd 2>&1) | ForEach-Object { Format-NativeLine $_ }) -join "`n"
    }

    $code = $LASTEXITCODE

    if ($code -ne 0 -and -not $AllowFailure) {
        Stop-Setup -Step $Step -Reason "command exited with code $code" -Detail $output
    }

    return [pscustomobject]@{ ExitCode = $code; Output = $output }
}

try {

    # --- 1. Resolve paths via git (works from main checkout OR any worktree) ----
    # - topLevel: current working tree's root (source of .env / .mcp.json)
    # - WorktreeRoot: current working tree's .claude/worktrees folder
    # NOTE: do NOT `Set-Location` anywhere here - the script is normally invoked
    # from inside a worktree, and `git worktree add -b` (without an explicit
    # source) uses the current branch's HEAD. If we cd elsewhere first, the new
    # branch forks from the wrong place.
    $step = '[0/4] Resolve paths'

    $topLevel = (Invoke-Native $step { git rev-parse --show-toplevel }).Output.Trim()
    if (-not $topLevel) {
        Stop-Setup -Step $step -Reason "git rev-parse --show-toplevel returned nothing (not a git repository?)"
    }

    $WorktreeRoot = Join-Path $topLevel '.claude/worktrees'

    # --- 2. Safety: worktree root MUST be gitignored ----------------------------
    # Trailing slash forces git to match the directory pattern (without it, git
    # check-ignore on an absolute path can fail to match `.claude/worktrees/`).
    $step = '[0/4] Gitignore check'
    $ignored = Invoke-Native $step { git check-ignore -q "$WorktreeRoot/" } -AllowFailure
    if ($ignored.ExitCode -ne 0) {
        Stop-Setup -Step $step -Reason "worktree root '$WorktreeRoot' is NOT gitignored" `
                   -Detail "Add '.claude/worktrees/' to .gitignore, then re-run."
    }

    # --- 3. Refuse to clobber ---------------------------------------------------
    $step = '[0/4] Clobber check'
    $script:WorktreePath = Join-Path $WorktreeRoot $BranchName
    if (Test-Path $script:WorktreePath) {
        Stop-Setup -Step $step -Reason "path already exists: $script:WorktreePath" `
                   -Detail "Pick a different branch name, or remove the existing worktree first."
    }

    # --- 4. Capture source branch + create worktree -----------------------------
    # The new branch is always forked from THIS worktree's branch, never from
    # HEAD alone. This guarantees that calling setup-worktree from a feature
    # branch (e.g. 20-auth-...) produces a child branch whose ancestor is that
    # feature branch, regardless of detached-HEAD or unexpected index state.
    $step = '[1/4] git worktree add'
    Write-Host "[1/4] Creating worktree at $script:WorktreePath on branch '$BranchName' from current branch..." -ForegroundColor Cyan

    $SourceBranch = (Invoke-Native $step { git rev-parse --abbrev-ref HEAD }).Output.Trim()
    if (-not $SourceBranch -or $SourceBranch -eq 'HEAD') {
        Stop-Setup -Step $step -Reason "could not resolve current branch (detached HEAD?)" `
                   -Detail "Run setup-worktree from inside a branch checkout, e.g. cd <main checkout> first."
    }

    # `git worktree add -b <new> <path> <source>`:
    #   - Creates <new> at <source>'s tip and checks it out.
    #   - If a branch named <new> already exists, git refuses with a clear
    #     "branch already exists" error rather than silently attaching to the
    #     stale branch (the bug this comment replaces).
    Invoke-Native $step { git worktree add -b $BranchName $script:WorktreePath $SourceBranch } | Out-Null

    if (-not (Test-Path $script:WorktreePath)) {
        Stop-Setup -Step $step -Reason "git reported success but '$script:WorktreePath' does not exist"
    }
    $script:WorktreeCreated = $true

    Set-Location $script:WorktreePath

    # --- 5. Copy gitignored dev files from current project root -----------------
    # These are REQUIRED. A worktree without them cannot run, so a missing
    # source file is fatal rather than a warning.
    # We source from the worktree we are invoked from ($topLevel) - NOT from
    # the main checkout - so that calling setup-worktree from inside a parent
    # worktree provisions the new child with the same dev files.
    $step = '[2/4] Copy dev files'
    Write-Host "[2/4] Sourcing .env and .mcp.json from current project root:" -ForegroundColor Cyan
    Write-Host "       $topLevel" -ForegroundColor Cyan

    # Sanity-check that $topLevel is actually a project root before pulling
    # files from it. A mis-resolved source would silently pull junk.
    if (-not (Test-Path (Join-Path $topLevel 'package.json'))) {
        Stop-Setup -Step $step -Reason "source directory is not a project root: $topLevel" `
                   -Detail "Expected 'package.json' at the source root. Re-run from inside the project checkout."
    }

    foreach ($file in @(".env", ".mcp.json")) {
        $src = Join-Path $topLevel $file
        if (-not (Test-Path $src)) {
            Stop-Setup -Step $step -Reason "required file missing at project root: $src" `
                       -Detail "Create '$file' at '$topLevel', then re-run."
        }
        Copy-Item -Path $src -Destination $file -Force
        if (-not (Test-Path $file)) {
            Stop-Setup -Step $step -Reason "copy reported success but '$file' is not present in the worktree"
        }
    }

    # --- 6. Install dependencies -----------------------------------------------
    $step = '[3/4] npm install'
    Write-Host "[3/4] Running npm install..." -ForegroundColor Cyan
    Invoke-Native $step { npm install } -PassThruOutput | Out-Null

    if (-not (Test-Path 'node_modules')) {
        Stop-Setup -Step $step -Reason "npm install exited 0 but 'node_modules' was not created"
    }

    # --- 7. Generate Prisma client ---------------------------------------------
    $step = '[4/4] prisma generate'
    Write-Host "[4/4] Running npx prisma generate..." -ForegroundColor Cyan
    Invoke-Native $step { npx prisma generate } -PassThruOutput | Out-Null

} catch {
    # Safety net: any unforeseen terminating cmdlet error routes through the
    # same banner so callers never see a bare PowerShell stack trace.
    Stop-Setup -Step $(if ($step) { $step } else { 'unknown' }) `
               -Reason $_.Exception.Message `
               -Detail ($_.ScriptStackTrace)
}

Write-Host ""
Write-Host "Worktree ready at $(Get-Location)" -ForegroundColor Green
Write-Host "Branch: $BranchName" -ForegroundColor Green
Write-Host "Next: cd '$script:WorktreePath' and run 'npm run dev'" -ForegroundColor Green
exit 0
