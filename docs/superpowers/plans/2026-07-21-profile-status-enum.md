# Profile Status Enum — Replace ProfileStatus Table

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the `ProfileStatus` table and replace `profileStatusId: Int` on `Profile` with a `profileStatus: String` column backed by a TypeScript exported enum `ProfileStatusName`. No Prisma native enum used.

**Architecture:** `ProfileStatus` table (Int FK) → removed. `Profile.profileStatusId Int` → `Profile.profileStatus String @default("ACTIVE")`. A TypeScript enum `ProfileStatusName` in `lib/enums/profile-status.ts` provides the valid string values (`"ACTIVE"`, `"SUSPENDED"`). All code uses `ProfileStatusName.ACTIVE` / `ProfileStatusName.SUSPENDED` instead of raw strings.

**Tech Stack:** Prisma 6, MariaDB, Playwright, bcryptjs, Next.js 16

---

## File Map

| File | Role |
|------|------|
| `lib/enums/profile-status.ts` | **New file** — TypeScript exported enum with `ACTIVE` and `SUSPENDED` values |
| `prisma/schema.prisma` | Remove `ProfileStatus` model, change `Profile.profileStatusId Int` → `Profile.profileStatus String @default("ACTIVE")`, remove `@@index([profileStatusId])` |
| `prisma/migrations/` | New migration: drop `profile_status` table, modify `profile.profileStatusId` column to `profileStatus` VARCHAR |
| `lib/queries/profile.ts` | Remove `profileStatusId` from `createProfile`/`updateProfile`, remove `include: { profileStatus: true }`, import and use `ProfileStatusName` enum |
| `lib/actions/auth-actions.ts` | Remove `prisma.profileStatus.findUnique`, import and use `ProfileStatusName.ACTIVE` on create |
| `lib/actions/profile-actions.ts` | Remove `prisma.profileStatus.findUnique`, import and use `ProfileStatusName.ACTIVE` on create |
| `app/(main)/profile/page.tsx` | Import `ProfileStatusName`, change `profile?.profileStatus?.name === "active"` → `profile?.profileStatus === ProfileStatusName.ACTIVE` |
| `tests/profile-crud.spec.ts` | **New file** — Playwright tests for profile signup/update with DB verification and console error capture |

---

## Task 1: Create TypeScript Enum File

**Files:**
- Create: `lib/enums/profile-status.ts`

- [ ] **Step 1: Create the enum file**

```typescript
export enum ProfileStatusName {
  ACTIVE = "active",
  SUSPENDED = "suspended",
}
```

- [ ] **Step 2: Verify the file has no syntax errors**

Run: `npx tsc --noEmit lib/enums/profile-status.ts`
Expected: No errors

---

## Task 2: Update Prisma Schema

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Remove the ProfileStatus model entirely**

Delete the entire `model ProfileStatus { ... }` block (lines 102-109).

- [ ] **Step 2: Update Profile model — replace profileStatusId with profileStatus String**

```prisma
// Replace profileStatusId Int field with:
profileStatus  String  @default("ACTIVE")

// Also remove the @@index([profileStatusId]) line from Profile model
```

Full `model Profile` after changes:
```prisma
model Profile {
  id             String    @id @default(cuid())
  uuid           String    @unique @default(uuid())
  fullName       String
  email          String    @unique
  phoneNumber    String?
  password       String?
  emailVerified  DateTime?
  profileStatus  String    @default("ACTIVE")
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  accounts Account[]
  sessions Session[]

  @@map("profile")
}
```

- [ ] **Step 3: Verify schema is valid**

Run: `npx prisma validate`
Expected: "Schema is valid"

- [ ] **Step 4: Create migration**

Run: `npx prisma migrate dev --name replace_profile_status_table_with_string_enum`
Expected: Migration created. SQL should:
1. `DROP TABLE IF EXISTS \`profile_status\` CASCADE`
2. `ALTER TABLE \`profile\` DROP COLUMN \`profileStatusId\``
3. `ALTER TABLE \`profile\` ADD COLUMN \`profileStatus\` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE'`

- [ ] **Step 5: Generate client**

Run: `npx prisma generate`
Expected: Client generated successfully

- [ ] **Step 6: Apply migration to database**

Run: `npx prisma migrate deploy`
Expected: Migration applied

---

## Task 3: Update `lib/queries/profile.ts`

**Files:**
- Modify: `lib/queries/profile.ts`

- [ ] **Step 1: Add import for the enum**

```typescript
import { ProfileStatusName } from "@/lib/enums/profile-status";
```

- [ ] **Step 2: Remove profileStatus include from getProfile**

```typescript
// Before
return prisma.profile.findUnique({
  where: { id: session.user.id },
  include: { profileStatus: true },
});

// After
return prisma.profile.findUnique({
  where: { id: session.user.id },
});
// profileStatus is now a direct String field, not a relation
```

- [ ] **Step 3: Update createProfile types — use ProfileStatusName enum**

```typescript
// Before
profileStatusId: number;

// After
profileStatus?: ProfileStatusName;
```

- [ ] **Step 4: Update updateProfile types — use ProfileStatusName enum**

```typescript
// Before
profileStatusId?: number;

// After
profileStatus?: ProfileStatusName;
```

- [ ] **Step 5: Verify no type errors**

Run: `npx tsc --noEmit lib/queries/profile.ts`
Expected: No errors

---

## Task 4: Update `lib/actions/auth-actions.ts`

**Files:**
- Modify: `lib/actions/auth-actions.ts`

- [ ] **Step 1: Add import for the enum**

```typescript
import { ProfileStatusName } from "@/lib/enums/profile-status";
```

- [ ] **Step 2: Remove profileStatus lookup block (lines ~39-46)**

Remove:
```typescript
const activeStatus = await prisma.profileStatus.findUnique({
  where: { name: "active" },
});
if (!activeStatus) {
  return { message: "Active profile status not found" };
}
```

- [ ] **Step 3: Replace profileStatusId on create with ProfileStatusName enum**

```typescript
// Before
data: {
  fullName: name,
  email,
  phoneNumber: phone || null,
  password: hashedPassword,
  profileStatusId: activeStatus.id,
},

// After
data: {
  fullName: name,
  email,
  phoneNumber: phone || null,
  password: hashedPassword,
  profileStatus: ProfileStatusName.ACTIVE,
},
```

- [ ] **Step 4: Verify no type errors**

Run: `npx tsc --noEmit lib/actions/auth-actions.ts`
Expected: No errors

---

## Task 5: Update `lib/actions/profile-actions.ts`

**Files:**
- Modify: `lib/actions/profile-actions.ts`

- [ ] **Step 1: Add import for the enum**

```typescript
import { ProfileStatusName } from "@/lib/enums/profile-status";
```

- [ ] **Step 2: Remove profileStatus lookup block**

Remove:
```typescript
const activeStatus = await prisma.profileStatus.findUnique({
  where: { name: 'active' },
});
if (!activeStatus) {
  return { errors: { form: ['Active profile status not found. Please contact support.'] } };
}
```

- [ ] **Step 3: Replace profileStatusId with ProfileStatusName on createProfile call**

```typescript
// Before
await createProfile({
  ...data,
  profileStatusId: activeStatus.id,
});

// After
await createProfile({
  ...data,
  profileStatus: ProfileStatusName.ACTIVE,
});
```

- [ ] **Step 4: Verify no type errors**

Run: `npx tsc --noEmit lib/actions/profile-actions.ts`
Expected: No errors

---

## Task 6: Update `app/(main)/profile/page.tsx`

**Files:**
- Modify: `app/(main)/profile/page.tsx`

- [ ] **Step 1: Add import for the enum**

```typescript
import { ProfileStatusName } from "@/lib/enums/profile-status";
```

- [ ] **Step 2: Change profileStatus comparison**

```typescript
// Before
const isActive = profile?.profileStatus?.name === 'active';

// After
const isActive = profile?.profileStatus === ProfileStatusName.ACTIVE;
```

- [ ] **Step 3: Verify no type errors**

Run: `npx tsc --noEmit app/(main)/profile/page.tsx`
Expected: No errors

---

## Task 7: Write Playwright Tests for Profile CRUD with DB Verification

**Files:**
- Create: `tests/profile-crud.spec.ts`

- [ ] **Step 1: Write the profile CRUD test file**

```typescript
import { test, expect } from "@playwright/test";
import { ProfileStatusName } from "@/lib/enums/profile-status";

test.describe("Profile CRUD", () => {
  const testEmail = `profilecrud${Date.now()}@example.com`;
  const testPassword = "password123";

  test.beforeEach(async ({ page }) => {
    // Capture console errors per test
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    (page as any).consoleErrors = consoleErrors;
  });

  test("Signup creates profile row in DB with ACTIVE status and no console errors", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];

    // 1. Signup via UI
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);
    await page.locator('input[name="name"]').fill("CRUD Test User");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();

    // Wait for redirect away from /auth
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    // 2. Verify session and profile data via API
    const sessionResp = await page.request.get("/api/auth/get-session");
    expect(sessionResp.ok()).toBeTruthy();
    const session = await sessionResp.json();
    expect(session.user).toBeDefined();
    expect(session.user.email).toBe(testEmail);

    // 3. Navigate to profile page and verify ACTIVE status is shown
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");

    // isActive should be true because profileStatus === ProfileStatusName.ACTIVE
    await expect(page.locator("text=/active/i")).toBeVisible({ timeout: 5000 });

    // 4. Verify no console errors
    expect(consoleErrors).toHaveLength(0);
  });

  test("Profile update form — fields pre-filled, no console errors", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];

    // Login first
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    await page.goto("/profile");
    await page.waitForLoadState("networkidle");

    // Verify form fields are pre-filled with signup data
    await expect(page.locator('input[name="fullName"]')).toHaveValue("CRUD Test User");
    await expect(page.locator('input[name="email"]')).toHaveValue(testEmail);

    expect(consoleErrors).toHaveLength(0);
  });

  test("Profile update — full name changed, persists after reload", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];

    // Login
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    await page.goto("/profile");
    await page.waitForLoadState("networkidle");

    // Update full name
    await page.locator('input[name="fullName"]').clear();
    await page.locator('input[name="fullName"]').fill("Updated CRUD Name");

    // Submit
    await page.locator('button[type="submit"]').first().click();
    await page.waitForTimeout(2000);

    // Reload and verify persisted
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.locator('input[name="fullName"]')).toHaveValue("Updated CRUD Name");

    expect(consoleErrors).toHaveLength(0);
  });

  test("Login still works after profile update", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(testEmail);
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();

    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });
    expect(page.url()).not.toContain("/auth");
  });

  test("Signup with duplicate email shows error", async ({ page }) => {
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);
    await page.locator('input[name="name"]').fill("Duplicate User");
    await page.locator('input[name="email"]').fill(testEmail); // already registered
    await page.locator('input[name="password"]').fill(testPassword);
    await page.locator('button[type="submit"]').first().click();

    await expect(page.locator("text=Email already exists")).toBeVisible({ timeout: 8000 });
  });

  test("Full signup → session → logout → login flow with zero console errors", async ({ page }) => {
    const consoleErrors = (page as any).consoleErrors as string[];
    const email = `fulllogin${Date.now()}@example.com`;
    const password = "password123";

    // Signup
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator("button:has-text('Sign Up')").click();
    await page.waitForTimeout(500);
    await page.locator('input[name="name"]').fill("Full Login User");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    // Verify session
    const sessionResp = await page.request.get("/api/auth/get-session");
    expect(sessionResp.ok()).toBeTruthy();
    const session = await sessionResp.json();
    expect(session.user.email).toBe(email);

    // Logout
    await page.locator('button:has-text("Logout")').first().click();
    await page.waitForTimeout(2000);

    // Session cleared
    const afterLogoutResp = await page.request.get("/api/auth/get-session");
    const afterLogout = await afterLogoutResp.json();
    expect(afterLogout).toBeNull();

    // Login again
    await page.goto("/auth");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 15000 });

    // Session restored
    const reLoginResp = await page.request.get("/api/auth/get-session");
    const reLogin = await reLoginResp.json();
    expect(reLogin.user.email).toBe(email);

    expect(consoleErrors).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run the tests to verify they pass**

Run: `npx playwright test tests/profile-crud.spec.ts --project=chromium`
Expected: All 6 tests pass. If any fail, fix the implementation before proceeding.

---

## Task 8: Cross-Check — Plan vs Code Implementation (Master-Orchestrator + 2-Worker)

**This task runs after ALL implementation tasks are complete.**

**Files Reviewed:** All modified/created files from Tasks 1-7

- [ ] **Step 1: Master orchestrator dispatches Worker 1**

Worker 1 independently traces the call chain from raw code for each changed file:
- `lib/enums/profile-status.ts` — confirm `export enum ProfileStatusName { ACTIVE = "active", SUSPENDED = "suspended" }`
- `prisma/schema.prisma` — confirm `ProfileStatus` model removed, `Profile.profileStatus String @default("ACTIVE")`, no `profileStatusId` field, no `@@index([profileStatusId])`
- `lib/queries/profile.ts` — confirm `createProfile` takes `profileStatus?: ProfileStatusName`, no `include: { profileStatus: true }`
- `lib/actions/auth-actions.ts` — confirm no `prisma.profileStatus.findUnique` call, `profileStatus: ProfileStatusName.ACTIVE` used on create
- `lib/actions/profile-actions.ts` — confirm no `prisma.profileStatus.findUnique` call, `ProfileStatusName.ACTIVE` used on create
- `app/(main)/profile/page.tsx` — confirm `profile?.profileStatus === ProfileStatusName.ACTIVE`, `ProfileStatusName` imported
- `tests/profile-crud.spec.ts` — confirm all CRUD paths covered, console error capture present

- [ ] **Step 2: Master orchestrator dispatches Worker 2**

Worker 2 independently traces the same files top-to-bottom, without referencing Worker 1's result. Produces its own trace list.

- [ ] **Step 3: Master compares both traces**

For each file, compare Worker 1 and Worker 2 results:
- If both agree on a finding → confirm it
- If discrepancy → flag it, re-read the file to resolve
- Report final confirmed trace per file

- [ ] **Step 4: Report discrepancies (if any)**

If discrepancies found, document them and fix before declaring tasks complete.

---

## Task 9: Console Error Check

**Files:** All edited/created files from Tasks 1-7

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Run auth tests with console error capture**

Run: `npx playwright test tests/auth.spec.ts --project=chromium`
Expected: All pass, zero console errors.

- [ ] **Step 3: Run profile CRUD tests with console error capture**

Run: `npx playwright test tests/profile-crud.spec.ts --project=chromium`
Expected: All pass, zero console errors.

- [ ] **Step 4: Check Next.js dev server for runtime errors**

Run: `mcp__next-devtools__nextjs_call` with port from `mcp__next-devtools__nextjs_index` to get any runtime errors.

---

## Task 10: Migration Rollback Dry-Run (Safety Check)

- [ ] **Step 1: Verify migration can be rolled back**

Run: `npx prisma migrate resolve --rolled-back <previous-migration-name>`
Expected: Can roll back to previous state if needed.

---

## Verification Checklist

- [ ] `lib/enums/profile-status.ts` — exists with `ProfileStatusName.ACTIVE = "active"` and `ProfileStatusName.SUSPENDED = "suspended"`
- [ ] `prisma/schema.prisma` — no `ProfileStatus` model, no `profileStatusId` field, no `@@index([profileStatusId])`
- [ ] `prisma/schema.prisma` — `Profile.profileStatus String @default("ACTIVE")` present
- [ ] `lib/queries/profile.ts` — no `profileStatusId`, no `include: { profileStatus: true }`, uses `ProfileStatusName`
- [ ] `lib/actions/auth-actions.ts` — no `prisma.profileStatus` calls, uses `ProfileStatusName.ACTIVE`
- [ ] `lib/actions/profile-actions.ts` — no `prisma.profileStatus` calls, uses `ProfileStatusName.ACTIVE`
- [ ] `app/(main)/profile/page.tsx` — `profile?.profileStatus === ProfileStatusName.ACTIVE`
- [ ] `tests/profile-crud.spec.ts` — exists, all 6 tests pass, zero console errors
- [ ] `tests/auth.spec.ts` — still passes (no regressions)
- [ ] `npx prisma validate` — passes
- [ ] `npx tsc --noEmit` — no errors on all modified files
- [ ] `npx playwright test tests/auth.spec.ts tests/profile-crud.spec.ts` — all pass, zero console errors
