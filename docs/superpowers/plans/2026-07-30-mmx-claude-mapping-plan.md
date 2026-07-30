# MMX CLI Mapping in CLAUDE.md Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact, accurate operational summary of the MMX CLI skill to `CLAUDE.md` without changing the MMX skill itself.

**Architecture:** Keep `.claude/skills/mmx/SKILL.md` as the detailed source for commands and flags. Add a concise `MMX CLI` subsection under `CLAUDE.md`'s `Skills Routing` section so project guidance explains triggers, supported operations, execution safeguards, output handling, and error handling.

**Tech Stack:** Markdown documentation, Git, Bash utilities for diff and validation.

## Global Constraints

- Modify only `CLAUDE.md` during implementation.
- Do not change `.claude/skills/mmx/SKILL.md`.
- Do not run MMX commands or make external service calls.
- Use `--quiet --output json` for agent-mode MMX calls.
- Check quota before video or music generation and stop when the current interval has no remaining quota.
- Prefer asynchronous video generation unless the user explicitly requests an immediate download.
- Use `./tmp/` as the default project-local asset directory unless another output path is provided.
- Preserve the project's concise communication style and Markdown conventions.

---

### Task 1: Add MMX routing and operational guidance

**Files:**
- Modify: `CLAUDE.md:104-123` under `## Skills Routing`
- Reference only: `.claude/skills/mmx/SKILL.md:1-96`

**Interfaces:**
- Consumes: MMX trigger, command, invocation, output, and error rules from `.claude/skills/mmx/SKILL.md`.
- Produces: A project-level `MMX CLI` subsection that future agents can use to decide when and how to invoke the custom skill.

- [ ] **Step 1: Insert the MMX entry after the custom-skills table**

Add a subsection with this content, adapting surrounding spacing only as needed:

```markdown
### MMX CLI

Use `.claude/skills/mmx/SKILL.md` when the user mentions `mmx`/`minimax` or requests text chat, image/video generation, speech synthesis, music generation or covers, image understanding, web search, or quota checks.

- **Supported commands**: `text chat`, `image generate`, `video generate`/`task get`/`download`, `speech synthesize`, `music generate`/`cover`, `vision describe`, `search query`, and `quota show`.
- **Agent invocation**: Always pass `--quiet --output json`.
- **Heavy operations**: Run `mmx quota show --quiet --output json` before video or music generation. If `current_interval_remaining_percent` is `0`, report the limit and do not call generation. Prefer `video generate --async`; use `--download` only when the user explicitly wants the file immediately.
- **Output paths**: Save assets under `./tmp/` by default; honor an explicit `--out-dir` or `--out` path.
- **Result handling**: Surface text responses directly, report saved file paths or URLs, summarize key quota fields, and show the top three web-search results unless the user asks for more.
- **Errors**: Exit code `2` means re-check flags and retry once; `3` means ask the user to authenticate; `4` means show remaining quota time; `5` means retry once then report failure; `10` means explain that content was filtered and suggest rephrasing. For other errors, show the last three stderr lines and suggest retrying.
```

- [ ] **Step 2: Review the wording against the MMX skill**

Check that every listed trigger and rule matches `.claude/skills/mmx/SKILL.md`. In particular, preserve the distinction between light operations (which skip quota preflight) and heavy video/music operations (which require it), and do not add unsupported commands or behavior.

- [ ] **Step 3: Inspect the focused diff**

Run:

```bash
git diff -- CLAUDE.md
```

Expected: Only the new MMX subsection appears, located under `## Skills Routing`; no unrelated existing guidance changes.

- [ ] **Step 4: Validate Markdown and repository state**

Run:

```bash
git diff --check -- CLAUDE.md
git status --short
```

Expected: `git diff --check` reports no whitespace errors. The status shows the intended `CLAUDE.md` modification and any pre-existing untracked files, with no generated MMX assets or other unrelated changes.

- [ ] **Step 5: Commit the focused documentation change after user approval**

Before committing, show the diff and proposed message to the user as required by `CLAUDE.md`:

```bash
git add CLAUDE.md
git commit -m "docs: map MMX CLI skill in CLAUDE.md"
```

Do not commit until the user explicitly approves the displayed diff and commit message.

## Final Verification Checklist

- [ ] `CLAUDE.md` names `.claude/skills/mmx/SKILL.md` as the detailed source.
- [ ] All supported MMX operation categories are listed.
- [ ] `--quiet --output json`, quota preflight, async video, output paths, result handling, and known exit-code mappings are documented.
- [ ] No MMX command was executed and no external service was called.
- [ ] `git diff --check -- CLAUDE.md` passes.
- [ ] The final diff contains no unrelated changes.
