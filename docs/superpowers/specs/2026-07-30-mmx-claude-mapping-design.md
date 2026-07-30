# MMX CLI Mapping in CLAUDE.md

## Context

The project contains a custom `.claude/skills/mmx/SKILL.md` skill that routes MiniMax operations through the `mmx` CLI. `CLAUDE.md` currently lists custom skills but does not describe MMX, so project guidance does not expose when or how to use it.

## Goal

Document MMX in `CLAUDE.md` as a compact operational summary while keeping the detailed command reference in the MMX skill file.

## Design

Add an `MMX CLI` subsection under `Skills Routing` after the custom-skills table. The section will contain:

1. **Purpose and triggers**
   - Link the behavior to `.claude/skills/mmx/SKILL.md`.
   - Identify direct `mmx`/`minimax` requests and requests for text, image, video, speech, music, vision, web search, or quota operations as triggers.

2. **Supported operations**
   - Text chat
   - Image and video generation
   - Speech synthesis
   - Music generation and covers
   - Image understanding
   - Web search
   - Quota checks

3. **Invocation and safety rules**
   - Use `--quiet --output json` for agent-mode calls.
   - Check quota before video or music generation; do not proceed when the current interval has no remaining quota.
   - Prefer asynchronous video generation and return the task ID unless the user explicitly requests an immediate download.
   - Use `./tmp/` as the default project-local asset directory unless the user provides another output path.

4. **Result and error handling**
   - Surface text responses directly.
   - Report generated file paths or URLs.
   - Summarize quota fields and show the top three web-search results unless the user asks for more.
   - Map known exit codes to the user-facing action defined by the skill; show the last three stderr lines for unknown errors.

## Scope boundaries

- Modify only `CLAUDE.md` during implementation.
- Do not copy the complete command or flag table into `CLAUDE.md`.
- Do not change `.claude/skills/mmx/SKILL.md`.
- Do not run MMX commands or make external service calls.

## Verification

- Confirm the new section accurately reflects `.claude/skills/mmx/SKILL.md`.
- Check Markdown formatting and placement under `Skills Routing`.
- Review the diff to ensure no unrelated content changes.
