---
name: codebase-exploration
description: Use when exploring a codebase before answering questions, adding features, debugging, or modifying behavior — even when CLAUDE.md, README, design specs, or your own memory seem to already contain the answer. Applies to any language or framework.
---

# Codebase Exploration

## Overview

Verify claims against source code before stating them as fact. CLAUDE.md, READMEs, design specs, findings docs, training data, and session memory all rot. The code is the only source of truth. Every claim needs evidence read this turn.

**Violating the letter of this rule is violating the spirit of this rule.**

## When to Use

- Before answering "how does X work" questions about a codebase
- Before adding features that follow existing patterns
- Before debugging — the reported symptom may already live in a stale doc
- Before recommending a file path, function, class, or constant name
- When a doc (CLAUDE.md, README, spec, finding) and the code disagree → trust the code, flag the doc

Skip only for claims with zero project dependency (general language syntax, well-known algorithm complexity). Anything project-specific must be verified.

## The Rule

**Every claim about this codebase must be backed by reading the actual code right now.**

Not "I remember this codebase." Not "the docs say so." Not "this framework works like that." Read the file. Confirm the line numbers.

A claim you can verify from memory is still unverified — memory is not source.

## Workflow

```dot
digraph explore_flow {
    "Need to make a claim about the code?" [shape=diamond];
    "Can point to file:line you read this turn?" [shape=diamond];
    "Read it now with Read/Grep/Glob" [shape=box];
    "Make the claim with citation" [shape=box];
    "Soften, qualify, or stay silent" [shape=box];

    "Need to make a claim about the code?" -> "Can point to file:line you read this turn?" [label="yes"];
    "Can point to file:line you read this turn?" -> "Read it now with Read/Grep/Glob" [label="no"];
    "Can point to file:line you read this turn?" -> "Make the claim with citation" [label="yes"];
    "Can point to file:line you read this turn?" -> "Soften, qualify, or stay silent" [label="no - can't read"];
}
```

1. **Claim needed** — you're about to state how something works, where something lives, or what pattern applies.
2. **Citation check** — can you point to a specific file:line you read this turn?
3. **If no, and you can read it** — stop. Read the file (or `grep`/`glob` if you don't know where) before saying anything.
4. **If yes** — make the claim and cite the file:line in the response.
5. **If no, and you genuinely cannot read it** — soften the claim, qualify it, or stay silent. Do not assert.

## What "Verified" Means

A claim is verified only if you can produce all three:

- **File path** (relative to repo root, forward slashes)
- **Line number or range** showing the relevant code
- **Quote** of the actual code, not a paraphrase

Verified: `OrderController::submit()` validates `customer_id` against the session before calling `create()` (`src/controllers/OrderController.php:42-58`).

Unverified (do not state as fact): "The base controller handles auth for all child controllers."

Acceptable soft claim when you can't read the file: "I haven't read the auth middleware yet — verify before relying on this."

## Common Rationalizations

| Excuse | Reality |
|---|---|
| "CLAUDE.md/docs document this" | Docs can be wrong or stale. Verify against code. |
| "I know this framework — it works like that" | Project-specific wrappers exist. Open the file. |
| "I've been told this works that way" | The user told you to verify. Do it. |
| "Quick answer, no time to read" | Quick wrong answers cost more than quick right ones. |
| "Docs are freshly checked in" | Even fresh docs drift from code instantly. |
| "Doc matches standard framework X exactly" | Plausible ≠ correct. Open and compare. |
| "I read it earlier this session" | Earlier reads don't count for a claim now. Re-read if claiming. |
| "User wants speed, not citations" | Citations ARE the answer. Without them it's hallucination. |
| "One-line answer, too small to verify" | One-line errors cost the same. Same rule applies. |
| "I'll cite the file but not re-read" | Fabricated citation is worse than none. Read, then cite. |

## Red Flags — STOP and Verify

You're about to skip verification if you:

- Plan to write code based on memory of an existing pattern without opening the source
- Will claim a base class / shared module "handles X for everyone" without reading it
- Will state a config key, env var, or constant name without searching for it
- Plan to paste a code block from CLAUDE.md / README / memory without opening the file this turn
- Frame a doc claim as "established" without verifying
- Will recommend a refactor based on what a file probably contains rather than what it does

**All of these mean: read the file first.**

## Tool Priority

When verifying, prefer dedicated tools over Bash:

1. **`Read`** — exact content of a specific file you can name (use `offset`/`limit` for large files)
2. **`Grep`** — find a symbol / constant / key across the codebase (use `-n` for line numbers)
3. **`Glob`** — discover what files exist before reading
4. **`Bash ls`** — verify a claimed file path exists (only when Read can't be used)

Never use Bash for `cat`, `grep`, `find` — the dedicated tools give better output and permission control.

## Verification Discipline

When reporting findings, mark every claim:

```markdown
Verified: OrderController checks session in middleware (src/controllers/OrderController.php:42-58)
Disagrees: README said base controller enforces auth — actual file shows it does not (src/core/BaseController.php:10-15)
Not verified: env var names in .env.example — file not yet read
```

Don't bury the unverified ones. Surface them so the user can decide what to trust.

## When Docs and Code Disagree

1. Trust the code
2. Tell the user: "Doc X says Y, code does Z"
3. Cite both
4. Do NOT silently fix the doc — that needs user direction and edit permission

## Limitations

- Doesn't replace `superpowers:systematic-debugging` for actual bug investigation
- Reading a file is necessary but not sufficient — also check `git log` for recent changes that may invalidate older reads
- Very large files: read the relevant section with `offset`/`limit` rather than the whole file
- Doesn't apply to claims about external knowledge with zero project dependency
