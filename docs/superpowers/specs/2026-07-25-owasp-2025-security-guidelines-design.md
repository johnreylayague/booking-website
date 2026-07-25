# OWASP 2025 Security Guidelines — Design Spec

**Goal:** Add OWASP 2025 compliance rule to `docs/workflow/07-security.md`.

**Architecture:** Add a "Code Security" section with OWASP 2025 guideline reference under existing sections.

---

## Change to docs/workflow/07-security.md

**Placement:** Add new section "## Code Security" with OWASP 2025 rule.

**Content:**

```markdown
## Code Security

- **OWASP 2025** — All code must follow [OWASP Top 10 2025](https://owasp.org/Top10/) guidelines to prevent common vulnerabilities:
  - **A01** Broken Access Control — Enforce authorization on every request
  - **A02** Cryptographic Failures — Use strong encryption for sensitive data
  - **A03** Injection — Validate and sanitize all user input
  - **A04** Insecure Design — Apply secure design patterns
  - **A05** Security Misconfiguration — Hardern defaults, least privilege
  - **A06** Vulnerable Components — Keep dependencies up to date
  - **A07** Auth Failures — Use secure session management
  - **A08** Data Integrity Failures — Validate data integrity
  - **A09** Logging Failures — Log security events with sufficient context
  - **A10** SSRF — Validate and sanitize all URLs and redirects
```

---

## Implementation

Single edit to `docs/workflow/07-security.md`:
- Replace placeholder "## Authentication" and subsequent sections with actual content including the new Code Security section.
