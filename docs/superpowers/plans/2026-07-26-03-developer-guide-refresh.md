# 03-Developer-Guide Refresh — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trim `03-developer-guide.md` by removing the Form Architecture section (lines 52-181), keeping Quick Start, Dev Workflow, Folder Structure, Naming Conventions, Code Standards, Admin Feature Structure, Dialog Wrapper Pattern, and Reference Implementations.

**Architecture:** Single file edit — delete lines 52-181 (Form Architecture section including Schema Pattern, Server Action Pattern, Form Component Pattern). All removed content is now covered by `05-frontend-conventions.md` and `06-backend-conventions.md`.

**Tech Stack:** Markdown

---

## File: `docs/workflow/03-developer-guide.md`

**Modify:** `docs/workflow/03-developer-guide.md:52-181` — delete Form Architecture section

---

### Task 1: Remove Form Architecture section

**Files:**
- Modify: `docs/workflow/03-developer-guide.md`

- [ ] **Step 1: Read the file to confirm current state**

Run: `Read docs/workflow/03-developer-guide.md`
Target: Verify lines 52-181 contain the Form Architecture section (Schema Pattern, Server Action Pattern, Form Component Pattern, Dialog Wrapper Pattern)

- [ ] **Step 2: Remove lines 52-181**

Delete the following from the file:
- Lines 52-181: The entire "Form Architecture" section including:
  - Lines 52-59: `## Form Architecture` header + intro text
  - Lines 60-76: Schema Pattern code block
  - Lines 78-106: Server Action Pattern code block
  - Lines 108-181: Form Component Pattern code block (through `## Admin Feature Structure` section header at line 183)

The file should now flow directly from line 51 (end of Code Standards) into line 183 (`## Admin Feature Structure`).

**After removal, the file structure should be:**
```
# Developer Guide

## Quick Start
## Dev Workflow
## Folder Structure
## Naming Conventions
## Code Standards
## Admin Feature Structure
## Dialog Wrapper Pattern
## Reference Implementations
```

- [ ] **Step 3: Commit**

```bash
git add docs/workflow/03-developer-guide.md
git commit -m "docs: trim developer guide, remove redundant form patterns

Form Architecture section moved to 05-frontend-conventions.md and
06-backend-conventions.md"
```
