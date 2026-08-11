---
name: github-repo-operations
description: Use when the user wants to create, update, view, or delete GitHub issues on the private repo johnreylayague/booking-website, or any other repo operation like PRs, comments, or labels
---

# GitHub Repo Operations

## Overview
Use the GitHub API directly via `curl` to interact with the private repo `johnreylayague/booking-website`. Token is read from the project's `.env` file.

## Token Access
Read `<project_root>\.env` — the GitHub PAT token is stored as `GITHUB_TOKEN=github_pat_...` (fine-grained PAT).

Default project root for this skill: `D:\Github\booking-website\.claude\worktrees\20-auth-add-user-type-admincustomer-role\.claude\worktrees\20-booking-pos`

## Quick Reference

| Operation | Method | Endpoint |
|-----------|--------|----------|
| List issues | GET | `https://api.github.com/repos/johnreylayague/booking-website/issues?state=all&per_page=100` |
| Get issue | GET | `https://api.github.com/repos/johnreylayague/booking-website/issues/{number}` |
| Create issue | POST | `https://api.github.com/repos/johnreylayague/booking-website/issues` |
| Update issue | PATCH | `https://api.github.com/repos/johnreylayague/booking-website/issues/{number}` |
| Close issue | PATCH | `https://api.github.com/repos/johnreylayague/booking-website/issues/{number}` |

## Bash Command Template

```bash
curl -s -H "Authorization: token $GITHUB_TOKEN" \
  -H "Content-Type: application/json" \
  -X METHOD \
  -d '{"body":"..."}' \
  "https://api.github.com/repos/johnreylayague/booking-website/issues"
```

## Examples

**Create issue:**
```bash
curl -s -H "Authorization: token $GITHUB_TOKEN" \
  -H "Content-Type: application/json" \
  -X POST \
  -d '{"title":"Bug: Login fails","body":"Steps to reproduce..."}' \
  "https://api.github.com/repos/johnreylayague/booking-website/issues"
```

**Update issue body:**
```bash
curl -s -H "Authorization: token $GITHUB_TOKEN" \
  -H "Content-Type: application/json" \
  -X PATCH \
  -d '{"body":"Updated body text"}' \
  "https://api.github.com/repos/johnreylayague/booking-website/issues/1"
```

**Close issue:**
```bash
curl -s -H "Authorization: token $GITHUB_TOKEN" \
  -H "Content-Type: application/json" \
  -X PATCH \
  -d '{"state":"closed"}' \
  "https://api.github.com/repos/johnreylayague/booking-website/issues/1"
```

## Common Mistakes
- Using `gh` CLI — it may not be installed; use `curl` with GitHub API instead
- Forgetting `Content-Type: application/json` header on POST/PATCH
- Using the wrong repo name — always `johnreylayague/booking-website`
