# OWASP 2025 Security Guidelines — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add OWASP 2025 compliance rule to `docs/workflow/07-security.md` with a "Code Security" section.

**Architecture:** Replace placeholder content in `07-security.md` with actual security guidelines including the new OWASP 2025 section.

**Tech Stack:** N/A (documentation only)

---

## File to Modify

- `docs/workflow/07-security.md`

---

## Task 1: Add OWASP 2025 Code Security section

**Files:**
- Modify: `docs/workflow/07-security.md`

- [ ] **Step 1: Read current 07-security.md**

Run: Read `docs/workflow/07-security.md`
Purpose: Verify current placeholder content before replacement.

- [ ] **Step 2: Write new 07-security.md content**

Use Write tool to replace the entire file with:

```markdown
# Security Guidelines

## Code Security

- **OWASP 2025** — All code must follow [OWASP Top 10 2025](https://owasp.org/Top10/) guidelines to prevent common vulnerabilities:
  - **A01** Broken Access Control — Enforce authorization on every request
  - **A02** Cryptographic Failures — Use strong encryption for sensitive data
  - **A03** Injection — Validate and sanitize all user input
  - **A04** Insecure Design — Apply secure design patterns
  - **A05** Security Misconfiguration — Harden defaults, least privilege
  - **A06** Vulnerable Components — Keep dependencies up to date
  - **A07** Auth Failures — Use secure session management
  - **A08** Data Integrity Failures — Validate data integrity
  - **A09** Logging Failures — Log security events with sufficient context
  - **A10** SSRF — Validate and sanitize all URLs and redirects

## Authentication

[TODO: Auth security measures]

## Data Protection

[TODO: Data handling]

## API Security

[TODO: API security measures]
```

- [ ] **Step 3: Verify OWASP 2025 section was added**

Run: Grep for "OWASP 2025" in `docs/workflow/07-security.md`
Expected: Found

- [ ] **Step 4: Commit**

```bash
git add docs/workflow/07-security.md
git commit -m "docs: add OWASP 2025 code security guidelines to 07-security

Add OWASP Top 10 2025 as Code Security section with A01-A10
categories.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Spec Coverage Check

- [x] OWASP 2025 Code Security section added — Task 1, Step 2
- [x] A01-A10 listed — Task 1, Step 2
- [x] Placeholder sections preserved — Task 1, Step 2

**No gaps found.**
