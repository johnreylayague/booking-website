# stop-print-summary.ps1
# Stop hook: always print a brief recap of the last assistant message as a
# systemMessage so the user sees a summary after every response.
#
# Input  (stdin JSON) : { "transcript_path": "...", ... }
# Output (stdout JSON): { "systemMessage": "[Recap] ..." }
# Exits 0 silently if the transcript is missing or has no assistant text.

[CmdletBinding()]
param()

# 1. Read the Stop hook payload from stdin.
$rawInput = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($rawInput)) { exit 0 }

try {
    $hookInput = $rawInput | ConvertFrom-Json -ErrorAction Stop
} catch {
    exit 0
}

$transcriptPath = $hookInput.transcript_path
if (-not $transcriptPath -or -not (Test-Path -LiteralPath $transcriptPath)) {
    exit 0
}

# 2. Walk the JSONL transcript and capture the last assistant text block.
$lastAssistantText = $null
try {
    Get-Content -LiteralPath $transcriptPath -ErrorAction Stop | ForEach-Object {
        $line = $_.Trim()
        if ([string]::IsNullOrEmpty($line)) { return }
        $entry = $null
        try { $entry = $line | ConvertFrom-Json -ErrorAction Stop } catch { return }
        if ($entry.type -ne 'assistant') { return }
        if (-not $entry.message -or -not $entry.message.content) { return }

        $text = ($entry.message.content |
            Where-Object { $_.type -eq 'text' -and $_.text } |
            ForEach-Object { $_.text }) -join "`n"
        if (-not [string]::IsNullOrWhiteSpace($text)) {
            $script:lastAssistantText = $text
        }
    }
} catch {
    exit 0
}

if ([string]::IsNullOrWhiteSpace($lastAssistantText)) { exit 0 }

# 3. Build a short recap by splitting on sentence boundaries and showing
#    the first + last sentences (or a single sentence / 200-char slice).
$normalized = ($lastAssistantText -replace '\s+', ' ').Trim()
$parts = @([regex]::Split($normalized, '(?<=[.!?])\s+') | Where-Object { $_ })

if ($parts.Count -ge 2) {
    $recap = "[Recap] $($parts[0].Trim()) ... $($parts[-1].Trim())"
} elseif ($parts.Count -eq 1) {
    $recap = "[Recap] $($parts[0].Trim())"
} else {
    $cap = if ($normalized.Length -gt 200) { $normalized.Substring(0, 200) + '...' } else { $normalized }
    $recap = "[Recap] $cap"
}

# 4. Emit the recap as a systemMessage.
$payload = @{ systemMessage = $recap }
[Console]::Out.WriteLine(($payload | ConvertTo-Json -Compress))
exit 0
