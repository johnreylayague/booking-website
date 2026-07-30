---
name: mmx
description: Use when the user wants to call MiniMax AI (mmx CLI) for text chat, image generation, video generation, speech synthesis, music generation, music cover, image understanding, web search, or quota checks. Triggers on phrases mentioning "mmx" or "minimax", or any specific capability ("generate an image", "search the web for X", "make a video", "text-to-speech", "describe this image", "what's my quota", etc.).
---

# mmx — Thin CLI passthrough for MiniMax AI

## When you fire

Confirm the user wants something mmx can do. Signals:

- Mentions "mmx" or "minimax" directly
- "generate an image / video / music / speech"
- "search the web for X"
- "describe this image" / "what's in this picture"
- "what's my quota" / "how much quota do I have"
- "ask mmx" / "ask minimax"

If intent is ambiguous, ask one clarifying question before calling.

## Invocation rules (agent mode)

Always:

- `--quiet` — suppress spinners and progress output
- `--output json` — machine-readable stdout for parsing

Pre-flight (heavy ops only):

- **Before `video generate` or `music generate`:** run `mmx quota show --quiet --output json` first. If `current_interval_remaining_percent` is 0, surface to user and do not call.
- **Light ops (text, image, search, vision, speech):** skip pre-flight.
- **Video generation:** prefer `--async --quiet` and return the task ID. Only use `--download` if the user explicitly wants the file now.

Output paths:

- Default asset dir: `./tmp/` (sandbox at project root)
- Override per request: `--out-dir public/images/`, `--out ./output.mp3`, etc.

## Commands

| Command | Use for | Key flags |
|---|---|---|
| `mmx text chat` | Chat completion | `--message`, `--system`, `--model`, `--max-tokens` |
| `mmx image generate` | Image from prompt | `--prompt`, `--aspect-ratio`, `--n`, `--out-dir`, `--seed` |
| `mmx video generate` | Video from prompt | `--prompt`, `--async`, `--download`, `--first-frame` |
| `mmx video task get` | Check video task status | `--task-id` |
| `mmx video download` | Download finished video | `--task-id`, `--out` |
| `mmx speech synthesize` | Text-to-speech | `--text`, `--out`, `--voice`, `--model`, `--speed` |
| `mmx music generate` | Music from prompt + lyrics | `--prompt`, `--lyrics`, `--instrumental`, `--out` |
| `mmx music cover` | Cover a reference song | `--prompt`, `--audio` / `--audio-file`, `--out` |
| `mmx vision describe` | Image to text | `--image` or `--file-id`, `--prompt` |
| `mmx search query` | Web search | `--q` |
| `mmx quota show` | Token plan usage | (no required flags) |

For full flag reference, see the global `mmx-cli` skill.

## Output handling

- Text response (chat, vision): surface verbatim to user
- File path or URL (image, video, audio): tell user the saved path
- JSON (quota): parse and surface key fields (remaining percent, time)
- Web search results: surface titles + links; pick top 3 unless asked for more

## Error handling

Map mmx exit codes to user-facing actions:

| Code | Meaning | Action |
|---|---|---|
| 0 | Success | Surface result |
| 2 | Usage error | Re-check flags, retry once |
| 3 | Auth error | Tell user: run `mmx auth login --api-key sk-...` |
| 4 | Quota exceeded | Show remaining time from quota JSON |
| 5 | Timeout | Retry once, then surface |
| 10 | Content filter | Tell user: content filtered, suggest rephrasing |

Other errors: show stderr tail (last 3 lines), suggest retry.

## Examples

```bash
# Web search
mmx search query --q "Next.js 16 breaking changes" --quiet --output json

# Image (saved to default ./tmp/)
mmx image generate --prompt "hero image for booking site" --out-dir ./tmp --quiet

# Vision (describe a screenshot)
mmx vision describe --image ./screenshot.png --prompt "What's on this page?" --quiet

# Quota check
mmx quota show --quiet --output json

# Video (async, return task ID)
mmx video generate --prompt "ocean waves" --async --quiet
```
