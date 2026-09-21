[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# PreToolUse hook: blocks destructive bash commands before they run.
# Pattern-matched against the raw command string from .tool_input.command.
# Returns JSON with hookSpecificOutput.permissionDecision = "deny" when matched.

$inputJson = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    exit 0
}

try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    exit 0
}

$toolCall = $payload.toolCall
$toolInput = $toolCall.args
if ($null -eq $toolInput) {
    exit 0
}

$command = if ($toolInput.CommandLine) { [string]$toolInput.CommandLine } else { [string]$toolInput.command }
if ([string]::IsNullOrWhiteSpace($command)) {
    exit 0
}

# Each entry: regex matched against the full command string.
# Order matters: more specific patterns first where overlap exists.
$blockedPatterns = @(
    # File-removal patterns commented out per user request — the hook no
    # longer blocks `rm`, `Remove-Item`, or their recursive/force variants.
    # Other safety mechanisms (CLAUDE.md undo rules, MCP error gate) still
    # apply. Kept as comments for documentation.
    # @{
    #     # Catches any rm with a target — single files, multiple files, force-only,
    #     # directories, etc. Anchored at start; requires whitespace after rm so the
    #     # pattern `rm` alone (which would error anyway) is not over-blocked.
    #     Pattern = '^\s*rm\s+'
    #     Reason  = 'Any file removal via rm is blocked. Use git revert, move files to a backup folder, or empty the file with > instead of deleting.'
    # },
    # @{
    #     # Catches any PowerShell Remove-Item invocation (with or without flags).
    #     Pattern = '^\s*Remove-Item\b'
    #     Reason  = 'Any file removal via Remove-Item is blocked. Use git revert or move files to a backup folder.'
    # },
    # @{
    #     # Legacy: rm -rf specifically. Now unreachable because the broad pattern above
    #     # matches first, but kept for documentation. Will be removed in a future pass.
    #     Pattern = 'rm\s+-(?=[rRfF]*[rR])(?=[rRfF]*[fF])[rRfF]+'
    #     Reason  = 'Recursive forced removal (rm -rf / rm -fr / rm -fR) is blocked. Move files to a backup folder or use git revert instead.'
    # },
    # @{
    #     # Legacy: Remove-Item -Recurse. Unreachable; broad pattern catches first.
    #     Pattern = 'Remove-Item\s+(?:-[A-Za-z]+\s+)*.*-(?:Recurse|r)\b'
    #     Reason  = 'Remove-Item -Recurse is destructive. Prefer moving files to a backup folder inside the project root.'
    # },
    # @{
    #     # Legacy: Remove-Item -Force. Unreachable; broad pattern catches first.
    #     Pattern = 'Remove-Item\s+(?:-[A-Za-z]+\s+)*.*-(?:Force|fo)\b'
    #     Reason  = 'Remove-Item -Force is destructive. Use -Confirm or move files to a backup folder instead.'
    # },
    @{
        Pattern = 'git\s+reset\s+--hard'
        Reason  = 'git reset --hard discards uncommitted changes. Use git revert for reversible history, or git restore --staged to unstage only.'
    },
    @{
        Pattern = 'git\s+push\s+--force(?:-with-lease)?\b'
        Reason  = 'Force push rewrites remote history. Coordinate with reviewers before using --force-with-lease.'
    },
    @{
        # Match -f immediately after `git push` OR after a remote + refspec.
        # The optional `(?:.*\s+)?` covers both `git push -f origin main` and
        # `git push origin main -f`.
        Pattern = 'git\s+push\s+(?:.*\s+)?-f\b'
        Reason  = 'Force push (-f) rewrites remote history. Prefer --force-with-lease only with explicit approval.'
    },
    @{
        Pattern = 'git\s+rebase\b'
        Reason  = 'git rebase rewrites commit history. Use git merge for local integration, or coordinate with reviewers before rebasing shared branches.'
    },
    @{
        Pattern = 'git\s+commit\s+--amend\b'
        Reason  = 'git commit --amend rewrites the last commit. Use a new corrective commit instead.'
    },
    @{
        Pattern = 'git\s+revert\b'
        Reason  = 'git revert creates an undo commit that effectively "uncommits" prior work. Use git commit --fixup=amend:<sha> or a new corrective commit instead.'
    },
    @{
        Pattern = 'git\s+reset\s+--(?:soft|mixed)\b'
        Reason  = 'git reset --soft/--mixed moves HEAD and can lose staged changes. Use git restore --staged to unstage specific files.'
    },
    @{
        Pattern = 'git\s+filter-(?:branch|repo)\b'
        Reason  = 'git filter-branch / git filter-repo rewrites entire history. Coordinate with all collaborators before running.'
    },
    @{
        Pattern = 'git\s+branch\s+-D\b'
        Reason  = 'git branch -D force-deletes an unmerged branch — commits may be unrecoverable. Use -d for merged branches only.'
    },
    @{
        Pattern = 'git\s+push\s+(?:.*\s+)?--delete\b'
        Reason  = 'git push --delete removes a remote branch and may break collaborator references. Confirm with the team first.'
    },
    @{
        Pattern = 'git\s+worktree\s+remove\b'
        Reason  = 'git worktree remove discards a worktree (--force can discard uncommitted changes). Confirm and back up before running.'
    },
    @{
        Pattern = 'git\s+checkout\s+--detach\b'
        Reason  = 'git checkout --detach enters detached HEAD mode — any commits made here can become orphaned.'
    },
    @{
        # Requires case-sensitive match because PowerShell -match is case-insensitive
        Pattern = 'git\s+checkout\s+-B\b'
        Reason  = 'git checkout -B force-creates or overwrites an existing branch. Use plain git checkout -b for new branches.'
        CaseSensitive = $true
    },
    @{
        Pattern = 'git\s+checkout\s+[0-9a-f]{7,40}\b'
        Reason  = 'git checkout <SHA> enters detached HEAD mode — any uncommitted work can be lost or orphaned.'
    },
    @{
        Pattern = 'git\s+branch\s+-m\b'
        Reason  = 'git branch -m renames the current branch — remote refs and upstream tracking become stale. Update remotes afterward.'
    },
    @{
        Pattern = 'git\s+reflog\s+expire\b'
        Reason  = 'git reflog expire prunes reflog entries — unrecoverable once cleared.'
    },
    @{
        Pattern = 'git\s+gc\s+--prune=now\b'
        Reason  = 'git gc --prune=now aggressively prunes loose objects — only run with explicit intent.'
    },
    @{
        Pattern = 'git\s+clean\s+-[a-zA-Z]*f[a-zA-Z]*d'
        Reason  = 'git clean -fd removes untracked files and directories. Verify with --dry-run first; tracked changes are safer to revert.'
    },
    @{
        Pattern = 'git\s+checkout\s+--\s'
        Reason  = 'git checkout -- <path> discards local changes. Use git restore --staged or git stash if you need to keep them.'
    },
    @{
        Pattern = 'git\s+restore\s+(?:--worktree|--source|--staged).*--worktree'
        Reason  = 'git restore --worktree discards uncommitted changes. Use git stash instead.'
    },
    @{
        Pattern = 'git\s+stash\s+(?:drop|clear)\b'
        Reason  = 'git stash drop / clear deletes stashed work. Stashes are only recoverable via the reflog.'
    },
    @{
        Pattern = '(?:npx\s+)?prisma\s+migrate\s+reset\b'
        Reason  = 'prisma migrate reset drops and recreates the database. Confirm with the user before running restoration.'
    },
    @{
        Pattern = 'docker\s+volume\s+rm\b'
        Reason  = 'docker volume rm deletes a named volume and all its data.'
    },
    @{
        Pattern = 'docker\s+system\s+prune\s+-a\b'
        Reason  = 'docker system prune -a removes all unused images, containers, and networks.'
    }
)

foreach ($entry in $blockedPatterns) {
    $isMatch = if ($entry.CaseSensitive) {
        [regex]::IsMatch($command, $entry.Pattern)
    } else {
        $command -match $entry.Pattern
    }
    if ($isMatch) {
        $reason = "BLOCKED by safety hook: $($entry.Reason) `n`nCommand: $command"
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

# No patterns matched; allow the command.
exit 0
