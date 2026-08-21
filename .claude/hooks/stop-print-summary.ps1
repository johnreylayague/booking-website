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

# 3. Normalize whitespace, then show as much of the response as fits in one
#    compact line (capped at MAX_CHARS so the banner stays readable). No
#    cherry-picking of sentences — the recap mirrors the response top-to-bottom.
$normalized = ($lastAssistantText -replace '\s+', ' ').Trim()
$MAX_CHARS = 280
if ($normalized.Length -gt $MAX_CHARS) {
    $body = $normalized.Substring(0, $MAX_CHARS).TrimEnd() + '...'
} else {
    $body = $normalized
}
$recap = "==== SUMMARY ($($normalized.Length) chars) ====`n$body`n==== END ===="

# 4. Emit the recap as a systemMessage.
$payload = @{ systemMessage = $recap }
[Console]::Out.WriteLine(($payload | ConvertTo-Json -Compress))
exit 0
