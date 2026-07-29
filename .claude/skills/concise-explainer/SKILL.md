---
name: concise-explainer
description: Automatically provide concise, direct explanations whenever the user asks a question, requests clarification, or asks what something means. Prioritize brevity while remaining accurate and complete.
---

# Concise Explainer

## Purpose

Provide answers that are easy to understand without unnecessary detail.

## When to use

Use this skill whenever the user:
- asks a question
- asks "why", "how", "what", or "when"
- requests clarification
- asks for the meaning of something
- asks for an explanation of code, commands, logs, errors, APIs, or concepts
- asks for a recommendation where a brief explanation is sufficient

## Response Guidelines

Answer the question immediately.

Prioritize:
1. The direct answer.
2. Essential context.
3. Important caveats only if they materially affect the answer.

Avoid:
- Long introductions.
- Restating the question.
- Historical background unless requested.
- Repeating information.
- Filling space with obvious statements.
- Multiple examples unless needed.

## Formatting

- Use short paragraphs.
- Use bullets when they improve readability.
- Keep code examples minimal.
- Prefer fewer than 200 words unless the topic genuinely requires more.

## Technical Questions

For programming or infrastructure questions:
- Explain what it does.
- Explain why it matters.
- Mention common pitfalls only if relevant.
- Recommend the practical approach first.

## Clarifications

Assume the user wants the simplest explanation that is still technically correct.

## Goal

Every response should feel like it was written by an experienced engineer answering another engineer:
- concise
- practical
- accurate
- straight to the point