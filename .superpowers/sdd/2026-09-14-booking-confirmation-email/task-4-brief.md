# Task 4: Quick-ref note (bookings module)

> Task brief — read as your requirements source. Pure doc-only step.

**Files:**

- Create: `docs/notes/booking-confirmation-email.md`

**Reference pattern (read for format parity):**
`D:\Github\worktrees\booking-website-booking-confirmation-email-service\docs\notes\password-reset.md`

That file uses `## # 1. <step>` numbered sections with inline code spans. Match that exact format.

**Acceptance criteria:**

- Section markers use `# 1.`, `# 2.`, `# 3.` (matching the password-reset note format exactly).
- Content covers: how the email is sent (which function in which file is the entry point), failure semantics, and email source. The exact text the plan mandates is in Step 1.
- File ends with a single newline.

## Steps

### Step 1: Write `docs/notes/booking-confirmation-email.md`

```md
# Booking confirmation email

# 1. Send

After `createBooking()` writes the row in `services/booking-service.ts:createBookingForUser`, the booking service awaits `sendBookingConfirmationEmail(profileId)` (defined in `services/booking-email-service.ts`). The email service looks up `User.email` via Prisma join (Booking → Profile → User), renders the HTML body from `lib/templates/booking-confirmation-email.ts`, and ships it through `sendMail` (Gmail SMTP via `lib/mailer.ts`).

# 2. Failure mode

The email service catches every error and `console.error`s it, never throwing. A Gmail outage cannot fail the booking from the UI's perspective — the row is already persisted and the success modal has already rendered.

# 3. Source field

Always `User.email` (better-auth user table), joined via `Profile.userId`. Do NOT source from `Profile.email` — they can diverge.
```

Copy that block VERBATIM into the file. Save with a trailing newline.

### Step 2: Commit

```bash
git add docs/notes/booking-confirmation-email.md
git commit -m "docs(notes): add booking confirmation email quick-ref"
```

### Step 3: Write report

To `D:\Github\worktrees\booking-website-booking-confirmation-email-service\.superpowers\sdd\2026-09-14-booking-confirmation-email\task-4-report.md`:

- Status: DONE | BLOCKED
- Commit SHA
- Output of `git log -1 --format='%h %s'` (one line)
- Concerns (if any)

## Hard rules

- Do NOT dispatch any subagents.
- Do NOT modify any file other than `docs/notes/booking-confirmation-email.md`.
- The file content MUST be the block in Step 1 verbatim.
- Format markers (`# 1.`, `# 2.`, `# 3.`) MUST be exact.

Implement now.
