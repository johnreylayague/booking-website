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

$toolInput = $payload.tool_input
if ($null -eq $toolInput) {
    exit 0
}

$command = [string]$toolInput.command
if ([string]::IsNullOrWhiteSpace($command)) {
    exit 0
}

# Each entry: regex matched against the full command string.
# Order matters: more specific patterns first where overlap exists.
$blockedPatterns = @(
    @{
        # Require BOTH r/R (recursive) AND f/F (force) in the flag cluster.
        # Two lookahead assertions guarantee both letters appear; the trailing
        # class consumes the cluster. Avoids the false positive on `rm -f file`.
        Pattern = 'rm\s+-(?=[rRfF]*[rR])(?=[rRfF]*[fF])[rRfF]+'
        Reason  = 'Recursive forced removal (rm -rf / rm -fr / rm -fR) is blocked. Move files to a backup folder or use git revert instead.'
    },
    @{
        Pattern = 'Remove-Item\s+(?:-[A-Za-z]+\s+)*.*-(?:Recurse|r)\b'
        Reason  = 'Remove-Item -Recurse is destructive. Prefer moving files to a backup folder inside the project root.'
    },
    @{
        Pattern = 'Remove-Item\s+(?:-[A-Za-z]+\s+)*.*-(?:Force|fo)\b'
        Reason  = 'Remove-Item -Force is destructive. Use -Confirm or move files to a backup folder instead.'
    },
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
    if ($command -match $entry.Pattern) {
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
