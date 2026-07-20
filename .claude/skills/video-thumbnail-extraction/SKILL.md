---
name: video-thumbnail-extraction
description: Use when extracting a thumbnail frame from a video file and FFmpeg may not be installed
---

# Video Thumbnail Extraction

## Overview
Extract a single frame from a video file as a JPG image while preserving the original aspect ratio. Automatically installs FFmpeg portable to `vendor/ffmpeg/bin/` if not already available.

## Installation Rules (per CLAUDE.md)

- **Always isolate** — FFmpeg MUST be installed to `vendor/ffmpeg/bin/` within project root
- **Never global** — Never install FFmpeg globally (no system-wide installation)
- **Notify on global attempt** — If any command attempts global installation, immediately notify the user and stop execution

## When to Use

- Creating a thumbnail preview image from a video
- Video reel or clip needs a static image representation
- FFmpeg availability is uncertain in the environment

## Core Pattern

### Step 1: Check for FFmpeg

```bash
test -f vendor/ffmpeg/bin/ffmpeg.exe && echo "found" || echo "not found"
```

### Step 2: Install FFmpeg if not found

```bash
mkdir -p vendor/ffmpeg/bin
curl -L -o vendor/ffmpeg/ffmpeg.zip "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip"
unzip -o vendor/ffmpeg/ffmpeg.zip -d vendor/ffmpeg/temp
cp vendor/ffmpeg/temp/ffmpeg-master-latest-win64-gpl/bin/* vendor/ffmpeg/bin/
rm -rf vendor/ffmpeg/temp vendor/ffmpeg/ffmpeg.zip
```

### Step 3: Extract thumbnail (preserve aspect ratio)

```bash
./vendor/ffmpeg/bin/ffmpeg.exe -i "video/path/file.mp4" -ss 00:00:01 -vframes 1 "output/thumb.jpg" -y
```

**Critical: Do NOT use `-s WxH`** — the `-s` flag forces a specific resolution and will shrink/crop the image. Omit it to keep original dimensions.

## Quick Reference

| Task | Command |
|------|---------|
| Check FFmpeg | `test -f vendor/ffmpeg/bin/ffmpeg.exe` |
| Install FFmpeg | BtbN portable to `vendor/ffmpeg/bin/` (isolated, never global) |
| Extract frame | `-ss TIMESTAMP -vframes 1` (no `-s` flag) |
| Verify resolution | `vendor/ffmpeg/bin/ffprobe.exe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 output.jpg` |

## Common Mistakes

| Mistake | Problem | Fix |
|---------|---------|-----|
| Using `-s 600x400` | Shrinks/crops to forced dimensions | Remove `-s` flag entirely |
| Extracting from 00:00:00 | Black frame (no content yet) | Use `-ss 00:00:01` or later |
| Overwriting source video | Data loss | Use `-y` flag to auto-confirm |
| Global installation | Violates project isolation rules | Always use `vendor/ffmpeg/bin/` |
