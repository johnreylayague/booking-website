# Docs Workflow Folder + CLAUDE.md Mapping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a `docs/workflow/` folder with standard project management .md files and add a mapping section to `CLAUDE.md`.

**Architecture:** This follows the existing `docs/workflow/` and `docs/superpowers/specs/` pattern — a dedicated subfolder under `docs/` with well-named markdown files. The `CLAUDE.md` "Docs Conventions" section will be updated to reference the new folder.

**Tech Stack:** Plain Markdown, file system only.

---

## File Structure

| File | Purpose |
|------|---------|
| `docs/workflow/00-index.md` | Master list of all task docs with descriptions |
| `docs/workflow/01-prd.md` | Product Requirements Document |
| `docs/workflow/02-architecture.md` | Architecture overview |
| `docs/workflow/03-dev-guide.md` | Developer setup & workflow guide |
| `docs/workflow/04-design-spec.md` | Design specification |
| `docs/workflow/05-homepage-design-plan.md` | Homepage design plan |
| `docs/workflow/06-security.md` | Security guidelines |
| `docs/workflow/07-refactor-summary.md` | Refactor summary |
| `docs/workflow/08-design-system.md` | Design system documentation |
| `docs/workflow/09-implementation-plan.md` | Implementation plan |
| `docs/workflow/10-project-audit.md` | Project audit |
| `docs/workflow/11-quality-report.md` | Quality report |
| `docs/workflow/12-frontend-ui-rules.md` | Frontend UI rules |
| `docs/workflow/13-backend-security-rules.md` | Backend security rules |
| `docs/workflow/14-plan-redo-organization.md` | Plan/organization notes |
| `CLAUDE.md` | Add docs/workflow reference in Docs Conventions |

---

### Task 1: Create `docs/workflow/` folder structure and all .md stub files

**Files:**
- Create: `docs/workflow/00-index.md`
- Create: `docs/workflow/01-prd.md`
- Create: `docs/workflow/02-architecture.md`
- Create: `docs/workflow/03-dev-guide.md`
- Create: `docs/workflow/04-design-spec.md`
- Create: `docs/workflow/05-homepage-design-plan.md`
- Create: `docs/workflow/06-security.md`
- Create: `docs/workflow/07-refactor-summary.md`
- Create: `docs/workflow/08-design-system.md`
- Create: `docs/workflow/09-implementation-plan.md`
- Create: `docs/workflow/10-project-audit.md`
- Create: `docs/workflow/11-quality-report.md`
- Create: `docs/workflow/12-frontend-ui-rules.md`
- Create: `docs/workflow/13-backend-security-rules.md`
- Create: `docs/workflow/14-plan-redo-organization.md`
- Modify: `CLAUDE.md:130-136` (Docs Conventions section)

- [ ] **Step 1: Create `docs/workflow/00-index.md`**

```markdown
# Tasks Index

Master index of project task and planning documents.

## Documents

| # | Document | Description |
|---|----------|-------------|
| 01 | [PRD](./01-prd.md) | Product Requirements Document |
| 02 | [Architecture](./02-architecture.md) | System architecture overview |
| 03 | [Dev Guide](./03-dev-guide.md) | Developer setup and workflow |
| 04 | [Design Spec](./04-design-spec.md) | Design specifications |
| 05 | [Homepage Design Plan](./05-homepage-design-plan.md) | Homepage design |
| 06 | [Security](./06-security.md) | Security guidelines |
| 07 | [Refactor Summary](./07-refactor-summary.md) | Refactoring notes |
| 08 | [Design System](./08-design-system.md) | Design system docs |
| 09 | [Implementation Plan](./09-implementation-plan.md) | Implementation tracking |
| 10 | [Project Audit](./10-project-audit.md) | Project audit results |
| 11 | [Quality Report](./11-quality-report.md) | Quality metrics |
| 12 | [Frontend UI Rules](./12-frontend-ui-rules.md) | UI development rules |
| 13 | [Backend Security Rules](./13-backend-security-rules.md) | Backend security rules |
| 14 | [Plan Redo Organization](./14-plan-redo-organization.md) | Planning organization |
```

- [ ] **Step 2: Create `docs/workflow/01-prd.md`**

```markdown
# Product Requirements Document (PRD)

> Status: [Draft/In Progress/Complete]

## Overview
[TODO: Describe the product vision and goals]

## User Stories
[TODO: List user stories]

## Requirements

### Functional Requirements
[TODO: List functional requirements]

### Non-Functional Requirements
[TODO: List non-functional requirements]

## Out of Scope
[TODO: List what's not included]
```

- [ ] **Step 3: Create `docs/workflow/02-architecture.md`**

```markdown
# Architecture

> Status: [Draft/In Progress/Complete]

## System Overview
[TODO: Describe system architecture]

## Tech Stack
- Framework: Next.js
- Database: Prisma + MariaDB
- Auth: better-auth
- UI: shadcn/ui + Tailwind CSS

## Component Architecture
[TODO: Describe components]

## Data Model
[TODO: Describe data model]
```

- [ ] **Step 4: Create `docs/workflow/03-dev-guide.md`**

```markdown
# Developer Guide

## Local Setup

```bash
npm install
npm run dev
```

## Development Workflow

1. Create a branch for each feature/fix
2. Write code following project conventions
3. Run tests before committing
4. Submit PR for review

## Code Conventions
- Follow existing patterns in codebase
- Use TypeScript for type safety
- Write concise, focused functions
```

- [ ] **Step 5: Create remaining stub files (04-14)**

Create: `docs/workflow/04-design-spec.md`
```markdown
# Design Specification

> Status: [Draft/In Progress/Complete]

## Overview
[TODO: Design overview]

## Visual Design
[TODO: Colors, typography, spacing]

## Component Library
[TODO: Available components]

## Layouts
[TODO: Page layouts]
```

Create: `docs/workflow/05-homepage-design-plan.md`
```markdown
# Homepage Design Plan

> Status: [Draft/In Progress/Complete]

## Goals
[TODO: Homepage objectives]

## Sections
[TODO: Page sections]

## Layout
[TODO: Wireframe/structure]
```

Create: `docs/workflow/06-security.md`
```markdown
# Security Guidelines

> Status: [Draft/In Progress/Complete]

## Authentication
[TODO: Auth security measures]

## Data Protection
[TODO: Data handling]

## API Security
[TODO: API security measures]
```

Create: `docs/workflow/07-refactor-summary.md`
```markdown
# Refactor Summary

> Status: [Draft/In Progress/Complete]

## Changes Made
[TODO: List refactoring changes]

## Rationale
[TODO: Why changes were made]

## Impact
[TODO: Impact on codebase]
```

Create: `docs/workflow/08-design-system.md`
```markdown
# Design System

> Status: [Draft/In Progress/Complete]

## Colors
[TODO: Color palette]

## Typography
[TODO: Font families and scales]

## Spacing
[TODO: Spacing system]

## Components
[TODO: Reusable components]
```

Create: `docs/workflow/09-implementation-plan.md`
```markdown
# Implementation Plan

> Status: [Draft/In Progress/Complete]

## Milestones
[TODO: Project milestones]

## Timeline
[TODO: Expected timeline]

## Progress
[TODO: Current progress]
```

Create: `docs/workflow/10-project-audit.md`
```markdown
# Project Audit

> Status: [Draft/In Progress/Complete]

## Code Quality
[TODO: Code quality assessment]

## Performance
[TODO: Performance metrics]

## Security
[TODO: Security audit results]

## Action Items
[TODO: Items to address]
```

Create: `docs/workflow/11-quality-report.md`
```markdown
# Quality Report

> Status: [Draft/In Progress/Complete]

## Test Coverage
[TODO: Coverage metrics]

## Bug Stats
[TODO: Bug statistics]

## Quality Metrics
[TODO: Quality indicators]
```

Create: `docs/workflow/12-frontend-ui-rules.md`
```markdown
# Frontend UI Rules

> Status: [Draft/In Progress/Complete]

## Component Guidelines
[TODO: Component rules]

## Styling Conventions
[TODO: CSS/styling rules]

## Accessibility
[TODO: Accessibility requirements]
```

Create: `docs/workflow/13-backend-security-rules.md`
```markdown
# Backend Security Rules

> Status: [Draft/In Progress/Complete]

## API Security
[TODO: API security rules]

## Data Validation
[TODO: Validation rules]

## Authentication/Authorization
[TODO: Auth rules]
```

Create: `docs/workflow/14-plan-redo-organization.md`
```markdown
# Plan Redo Organization

> Status: [Draft/In Progress/Complete]

## Purpose
[TODO: Why this document exists]

## Organization Structure
[TODO: How plans are organized]

## Naming Conventions
[TODO: File naming rules]
```

- [ ] **Step 6: Update `CLAUDE.md` Docs Conventions section**

Modify `CLAUDE.md` lines 130-136 to add the `docs/workflow/` folder:

**Old string (lines 130-136):**
```markdown
## Docs Conventions

- **Propose a dedicated folder** — When creating a new docs markdown file, first suggest a dedicated subfolder name (e.g., `docs/<topic>/`). If a folder for that topic already exists, write into it instead of creating a parallel one. Paths are `docs/<folder>/<file>.md`.
- **User-confirmed folder names** — Claude proposes the folder name; the user confirms before any file is created.
- **Existing folders take priority** — Always check `docs/` for an existing matching subfolder before creating a new one. New folder names require a new topic — never invent a synonym to bypass this.
- **No bare filenames** — Markdown files always go under a folder: `docs/<folder>/<file>.md`. No exceptions. If no folder fits the topic, propose one. Never create a file at `docs/<file>.md` directly.
- **Local-only files** — Files under `docs/local/` may be session-only; check `.gitignore` before committing anything in that folder.
```

**New string:**
```markdown
## Docs Conventions

- **Propose a dedicated folder** — When creating a new docs markdown file, first suggest a dedicated subfolder name (e.g., `docs/<topic>/`). If a folder for that topic already exists, write into it instead of creating a parallel one. Paths are `docs/<folder>/<file>.md`.
- **User-confirmed folder names** — Claude proposes the folder name; the user confirms before any file is created.
- **Existing folders take priority** — Always check `docs/` for an existing matching subfolder before creating a new one. New folder names require a new topic — never invent a synonym to bypass this.
- **No bare filenames** — Markdown files always go under a folder: `docs/<folder>/<file>.md`. No exceptions. If no folder fits the topic, propose one. Never create a file at `docs/<file>.md` directly.
- **Local-only files** — Files under `docs/local/` may be session-only; check `.gitignore` before committing anything in that folder.

### Docs Folder Structure

| Folder | Purpose |
|--------|---------|
| `docs/workflow/` | Project management docs (PRD, architecture, dev guide, design specs, audit reports, etc.) |
| `docs/superpowers/plans/` | Superpowers implementation plans |
| `docs/superpowers/specs/` | Superpowers design specifications |
| `docs/notes/` | Quick-reference notes and patterns |
| `docs/prisma/` | Prisma migration and schema docs |
| `docs/prompt/` | Prompt engineering documents |
| `docs/better-auth/` | better-auth setup and documentation |
| `docs/context/` | Project-specific rules and context |
```

- [ ] **Step 7: Commit**

```bash
git add docs/workflow/
git add CLAUDE.md
git commit -m "docs: add docs/workflow/ folder with project management templates"
```

---

## Self-Review Checklist

1. **Spec coverage:** All 14 files from the image are accounted for. `CLAUDE.md` updated.
2. **Placeholder scan:** All TODO sections are intentional — these are **stub templates** meant to be filled in by the user. This is by design, not a placeholder failure.
3. **Type consistency:** N/A — this is a documentation task, no code types involved.

**Plan complete and saved to `docs/superpowers/plans/2026-07-25-docs-tasks-folder-plan.md`.**

All paths in this plan are relative to the worktree root:
`D:\Github\booking-website\.claude\worktrees\2-authentication-v2\`

Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
