# Route Issue Tickets Update Plan

> **For agentic workers:** Use superpowers:github-repo-operations to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update the titles of 11 existing GitHub issue tickets to use descriptive names instead of "Route: /..."

**Architecture:** PATCH each existing GitHub issue via the GitHub REST API using curl to rename the title.

**Tech Stack:** GitHub REST API, curl, `.env` for token storage.

---

## Issue Title Updates

| # | Current Title | New Title |
|---|---------------|-----------|
| 1 | Route: / | Home Page |
| 2 | Route: /auth | Authentication |
| 3 | Route: /courts/[id] | Court Details |
| 4 | Route: /booking/confirmation | Booking Confirmation |
| 5 | Route: /bookings | Booking List |
| 6 | Route: /profile | User Profile |
| 7 | Route: /checkout | Checkout |
| 8 | Route: /admin | Admin Dashboard |
| 9 | Route: /admin/courts | Courts Management |
| 10 | Route: /admin/bookings | Bookings Management |
| 11 | Route: /admin/availability | Availability Management |

---

## Pre-Execution

- [ ] **Step 1: Verify `.env` exists at project root**

  Read `D:\Github\booking-website\.claude\worktrees\worktree-court-booking-impl\.env` and confirm `GITHUB_TOKEN=ghp_...` is present.

---

## Issue Update Tasks

### Task 1: Update All 11 Issue Titles

**Files:**
- Modify: `.env` (read-only, for token)
- Modify: GitHub issues (via API, no local files)

- [ ] **Step 1: Update issue #1 - Home Page**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Home Page"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/1"
  ```

- [ ] **Step 2: Update issue #2 - Authentication**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Authentication"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/2"
  ```

- [ ] **Step 3: Update issue #3 - Court Details**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Court Details"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/3"
  ```

- [ ] **Step 4: Update issue #4 - Booking Confirmation**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Booking Confirmation"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/4"
  ```

- [ ] **Step 5: Update issue #5 - Booking List**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Booking List"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/5"
  ```

- [ ] **Step 6: Update issue #6 - User Profile**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "User Profile"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/6"
  ```

- [ ] **Step 7: Update issue #7 - Checkout**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Checkout"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/7"
  ```

- [ ] **Step 8: Update issue #8 - Admin Dashboard**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Admin Dashboard"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/8"
  ```

- [ ] **Step 9: Update issue #9 - Courts Management**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Courts Management"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/9"
  ```

- [ ] **Step 10: Update issue #10 - Bookings Management**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Bookings Management"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/10"
  ```

- [ ] **Step 11: Update issue #11 - Availability Management**

  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    -H "Content-Type: application/json" \
    -X PATCH \
    -d '{"title": "Availability Management"}' \
    "https://api.github.com/repos/johnreylayague/booking-website/issues/11"
  ```

---

## Verification

- [ ] **Step 1: List all issues with `route` label**

  Run:
  ```bash
  curl -s -H "Authorization: token $GITHUB_TOKEN" \
    "https://api.github.com/repos/johnreylayague/booking-website/issues?state=all&per_page=100&labels=route"
  ```
  Expected: 11 issues with updated titles.

---

## Summary

| # | Route | New Title |
|---|-------|-----------|
| 1 | `/` | Home Page |
| 2 | `/auth` | Authentication |
| 3 | `/courts/[id]` | Court Details |
| 4 | `/booking/confirmation` | Booking Confirmation |
| 5 | `/bookings` | Booking List |
| 6 | `/profile` | User Profile |
| 7 | `/checkout` | Checkout |
| 8 | `/admin` | Admin Dashboard |
| 9 | `/admin/courts` | Courts Management |
| 10 | `/admin/bookings` | Bookings Management |
| 11 | `/admin/availability` | Availability Management |
