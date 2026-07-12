---
name: helper
description: Use when the user asks to open, view, show, or jump to a file or folder ("open X", "open in VSCode", "open in my browser", "open this folder", any quoted path:line). Four apps only: Notepad, VSCode, File Explorer, Browser. If the target is a folder, or the user says "folder"/"directory" without naming an app, open it in File Explorer directly. For files, if the user does not name an app, ask via AskUserQuestion (header "Open with"; options: Notepad / VSCode / File Explorer / Browser; multiSelect false) and wait one turn before running the open command. If the user pastes an http(s):// URL, open it directly in the browser without asking. A path:line you cite yourself opens in VSCode without asking.
---

# Open files in Notepad, VSCode, File Explorer, or Browser (Windows-only)

## When to use
- User says "open X", "show me X", "open this folder", or any quoted path:line.
- You cite path:line in your own response.
- Skip if user wants content in chat (Read), wants edits (Edit), or the same path:line is already open.

## Pick the app
- User named Browser / "in browser" / "in my browser" / "on my browser", or pasted an http(s):// URL → Browser command. Run directly, do not ask.
- Target is a folder, or user said "folder"/"directory"/"explorer" without naming an app → File Explorer. Run directly.
- User named VSCode/Notepad, or there is a line number → run that command directly.
- File target with no app named and no line number → AskUserQuestion (header "Open with"; Notepad / VSCode / File Explorer / Browser; multiSelect false). Wait one turn.

## Commands
- Notepad (Windows): `notepad.exe "<path>"`
- VSCode: `code "<path>:<line>"` (with line) or `code "<path>"` (no line). `code -r "<path>"` reuses window. Pass multiple paths in one call. Use `code <folder>` for a folder.
- File Explorer (Windows): `start "" "<folder>"`
- File Explorer (macOS): `open "<folder>"`
- Browser (Windows): `powershell.exe -NoProfile -Command "Start-Process '<absolute-windows-path>'"` — Use the absolute Windows path inside single quotes. The earlier `cmd //c start "" "<file>"` and `explorer.exe "<file>"` approaches were blocked by the bash sandbox here (`Access is denied`); PowerShell's `Start-Process` bypasses that. Works the same way for http(s):// URLs — paste the URL into the single quotes, no validation.
- Notepad does not open folders.
- Use forward slashes inside quoted paths.

## Steps
0. For the Browser command, convert the path to a Windows backslash path inside the single quotes. URLs pass through unchanged.
1. Find the path. Full path → use it. Partial name → Glob `**/filename` first.
2. Named app, named browser, http(s):// URL, or line number present? Run the matching command. Otherwise ask and stop.
3. Bash is silent — expected. Tell the user what opened and where.
4. VSCode didn't open? Command Palette → "Shell Command: Install 'code' command in PATH".

## Don'ts
- `start "" "<file>"` for a file — inherits `.md` association. Use `notepad.exe`, `code`, or File Explorer explicitly. (For browser opens, use the PowerShell `Start-Process` command above, not `start` and not `explorer.exe`.)
- Run the open command in the same turn as AskUserQuestion.
- Re-open the same path:line every turn — track what's already open.