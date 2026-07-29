# Admin & Customer User Type Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add user type differentiation (admin/customer) to the auth system using better-auth. Admin accounts created via seed only, with dedicated admin login page and middleware protection.

**Architecture:** Add `userType` field via better-auth's `additionalFields`. New customers get `userType = 'customer'` by default. Admin gets `userType = 'admin'` via seed. Separate admin login page at `/auth/admin/login` with middleware protecting `/admin/**` routes.

**Tech Stack:** better-auth ^1.6.23, @better-auth/prisma-adapter ^1.6.23, Prisma/MySQL

---

## File Map

| Layer | File | Status |
|-------|------|--------|
| Config | `lib/auth.ts` | Modify |
| DTO | `lib/dto/user.ts` | Create |
| DAL | `data/user-dto.ts` | Create |
| Seed | `prisma/seed.ts` | Modify |
| Route | `app/(public)/auth/admin/login/page.tsx` | Create |
| Component | `app/(public)/auth/admin/login/_components/admin-login-form.tsx` | Create |
| Middleware | `middleware.ts` | Create |

---

## Task 1: Update `lib/auth.ts` — Add `userType` to better-auth config

**Files:**
- Modify: `lib/auth.ts`

- [ ] **Step 1: Read current `lib/auth.ts`**

```typescript
import { betterAuth, } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { nextCookies } from "better-auth/next-js";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  plugins: [nextCookies()],
});
```

- [ ] **Step 2: Add `user.additionalFields` to auth config**

```typescript
import { betterAuth, } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { nextCookies } from "better-auth/next-js";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      userType: {
        type: ["admin", "customer"] as const,
        required: false,
        defaultValue: "customer" as const,
        input: false, // server-only — set by seed only
      },
    },
  },
  plugins: [nextCookies()],
});
```

- [ ] **Step 3: Commit**

```bash
git add lib/auth.ts
git commit -m "feat(auth): add userType additionalField to better-auth config

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 2: Run better-auth migration to add `userType` column

**Files:**
- None (runs Prisma migration)

- [ ] **Step 1: Run `npx auth migrate`**

Run: `npx auth migrate`
Expected: Migration runs and adds `userType` column to `user` table

- [ ] **Step 2: Commit migration**

```bash
git add prisma/
git commit -m "chore(db): add userType column to user table via better-auth migrate

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 3: Create `lib/dto/user.ts`

**Files:**
- Create: `lib/dto/user.ts`

- [ ] **Step 1: Create DTO file**

```typescript
export type UserTypeDTO = "admin" | "customer";

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
  userType: UserTypeDTO;
}

export interface AdminUserDTO {
  id: string;
  email: string;
  name: string;
  userType: UserTypeDTO;
  createdAt: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/dto/user.ts
git commit -m "feat(dto): add user DTOs (SessionUserDTO, AdminUserDTO, UserTypeDTO)

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 4: Create `data/user-dto.ts`

**Files:**
- Create: `data/user-dto.ts`

- [ ] **Step 1: Create user DAL file**

```typescript
import "server-only";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import type { SessionUserDTO, AdminUserDTO, UserTypeDTO } from "@/lib/dto/user";

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    userType: (session.user as any).userType as UserTypeDTO,
  };
}

export async function getAdminUserDTO(
  userId: string
): Promise<AdminUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, userType: "admin" },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    userType: user.userType as UserTypeDTO,
    createdAt: user.createdAt.toISOString(),
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add data/user-dto.ts
git commit -m "feat(dal): add user DAL (getSessionUserDTO, getAdminUserDTO)

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 5: Create admin login page at `app/(public)/auth/admin/login/page.tsx`

**Files:**
- Create: `app/(public)/auth/admin/login/page.tsx`

- [ ] **Step 1: Check existing auth layout at `app/(public)/auth/`**

Read `app/(public)/auth/layout.tsx` to understand the layout structure.

- [ ] **Step 2: Create admin login page**

```typescript
import { AdminLoginForm } from "../_components/admin-login-form";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Admin Login</h1>
          <p className="text-muted-foreground mt-1">
            Sign in to access the admin dashboard
          </p>
        </div>
        <AdminLoginForm />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/(public)/auth/admin/login/page.tsx
git commit -m "feat(auth): add admin login page route

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 6: Create `app/(public)/auth/admin/login/_components/admin-login-form.tsx`

**Files:**
- Create: `app/(public)/auth/admin/login/_components/admin-login-form.tsx`

Reference: `app/(public)/auth/_components/login-form.tsx`

- [ ] **Step 1: Read existing `login-form.tsx` for reference**

```typescript
// app/(public)/auth/_components/login-form.tsx
// Key differences for admin form:
// - No default email/password values
// - Redirects to /admin instead of /
// - Shows "Admin Login" context
```

- [ ] **Step 2: Create admin login form**

```typescript
"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { loginSchema, type LoginFormData } from "@/lib/schemas/auth-schema";
import { login } from "@/lib/actions/auth-actions";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";
import { showFormError } from "@/lib/utils/toast-utils";

export function AdminLoginForm() {
  const {
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = handleSubmit(async (data: LoginFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value != null) formData.set(key, value);
      });

      const result = await login(formData);

      if (result?.errors?.form) {
        const msgs = result.errors?.form;
        if (msgs?.length) showFormError(msgs.join(" "));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof LoginFormData, {
                message,
                type: "server",
              });
            });
          }
        });
        return;
      }

      router.push("/admin");
      router.refresh();
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="email"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Email</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ""}
              id={field.name}
              type="email"
              placeholder="admin@example.com"
              autoComplete="email"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="password"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Password</FieldLabel>
            <div className="relative">
              <Input
                {...field}
                value={field.value ?? ""}
                id={field.name}
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                autoComplete="current-password"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Logging in..." : "Login as Admin"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/(public)/auth/admin/login/_components/admin-login-form.tsx
git commit -m "feat(auth): add admin login form component

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 7: Create `middleware.ts` to protect `/admin/**` routes

**Files:**
- Create: `middleware.ts` at project root

- [ ] **Step 1: Create middleware**

```typescript
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect /admin/** routes
  if (pathname.startsWith("/admin")) {
    // Check for session cookie
    const sessionToken =
      request.cookies.get("better-auth.session_token") ||
      request.cookies.get("session_token");

    if (!sessionToken) {
      const loginUrl = new URL("/auth/admin/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Note: Full userType verification requires reading the session.
    // For middleware-level redirect, we verify via the session API in server actions.
    // The middleware here just ensures a session cookie exists.
    // Full authorization is done server-side per Section 4.1 of spec.
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
```

- [ ] **Step 2: Commit**

```bash
git add middleware.ts
git commit -m "feat(middleware): protect /admin routes with session check

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 8: Update `prisma/seed.ts` to add admin user

**Files:**
- Modify: `prisma/seed.ts`

- [ ] **Step 1: Read current seed.ts**

Check lines 163-170 where test user is created. Add admin user creation before closing `main()`.

- [ ] **Step 2: Add admin user creation after existing user creation**

Add after the test user creation (around line 170):

```typescript
// 4b. Create admin user
// Requires ADMIN_EMAIL and ADMIN_PASSWORD env vars — no fallback values
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminEmail || !adminPassword) {
  throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD env vars are required");
}

if (!(await prisma.user.findUnique({ where: { email: adminEmail } }))) {
  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      name: "Admin",
      userType: "admin",
    },
  });

  // Import hashPassword from better-auth/crypto
  const { hashPassword } = await import("better-auth/crypto");

  // Generate ID like better-auth does
  const { generateId } = await import("@better-auth/core/utils/id");

  await prisma.account.create({
    data: {
      id: generateId(),
      userId: admin.id,
      accountId: admin.email,
      providerId: "credential",
      password: await hashPassword(adminPassword),
    },
  });

  console.log(`Admin user created: ${adminEmail} / ${adminPassword}`);
}
```

- [ ] **Step 3: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(seed): add admin user creation with userType admin

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 9: Write Playwright tests for admin login

**Files:**
- Create: `tests/admin-auth.spec.ts`

- [ ] **Step 1: Create admin auth tests**

```typescript
import { test, expect } from "@playwright/test";
import { generateId } from "@better-auth/core/utils/id";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/prisma";

test.describe("Admin Auth Flow", () => {
  const adminEmail = `admin${Date.now()}@example.com`;
  const adminPassword = "admin-test-password";

  test.beforeAll(async () => {
    // Create admin user directly in DB (same as seed)
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        name: "Test Admin",
        userType: "admin",
      },
    });

    await prisma.account.create({
      data: {
        id: generateId(),
        userId: admin.id,
        accountId: admin.email,
        providerId: "credential",
        password: await hashPassword(adminPassword),
      },
    });
  });

  test("Admin login page loads", async ({ page }) => {
    await page.goto("/auth/admin/login");
    await expect(page.locator("h1")).toContainText("Admin Login");
  });

  test("Admin can login and access /admin", async ({ page }) => {
    await page.goto("/auth/admin/login");
    await page.waitForLoadState("networkidle");

    await page.locator('input[name="email"]').fill(adminEmail);
    await page.locator('input[name="password"]').fill(adminPassword);
    await page.locator('button[type="submit"]').click();

    // Should redirect to /admin
    await expect(page).toHaveURL(/.*\/admin/, { timeout: 10000 });
  });

  test("Customer cannot access /admin", async ({ page }) => {
    // Create customer
    const customerEmail = `customer${Date.now()}@example.com`;
    const customerPassword = "customer-test-password";

    const customer = await prisma.user.create({
      data: {
        email: customerEmail,
        name: "Test Customer",
        userType: "customer",
      },
    });

    await prisma.account.create({
      data: {
        id: generateId(),
        userId: customer.id,
        accountId: customer.email,
        providerId: "credential",
        password: await hashPassword(customerPassword),
      },
    });

    // Login as customer
    await page.goto("/auth/login");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="email"]').fill(customerEmail);
    await page.locator('input[name="password"]').fill(customerPassword);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => !url.toString().includes("/auth"), { timeout: 10000 });

    // Try to access /admin directly
    await page.goto("/admin");

    // Should redirect to /auth/admin/login (not /admin)
    await expect(page).not.toHaveURL(/.*\/admin(?:\/|$)/);
  });

  test.afterAll(async () => {
    // Cleanup
    await prisma.account.deleteMany({ where: { accountId: adminEmail } });
    await prisma.user.deleteMany({ where: { email: adminEmail } });
  });
});
```

- [ ] **Step 2: Run tests to verify**

Run: `npx playwright test tests/admin-auth.spec.ts`
Expected: All tests pass

- [ ] **Step 3: Commit**

```bash
git add tests/admin-auth.spec.ts
git commit -m "test(auth): add admin auth flow tests

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Self-Review Checklist

- [ ] Spec Section 1 (Database Migration) → Task 1, 2
- [ ] Spec Section 2 (Auth Routes) → Task 5, 6
- [ ] Spec Section 3.1 (DTO Layer) → Task 3
- [ ] Spec Section 3.2 (Query/DAL Layer) → Task 4 (data/user-dto.ts)
- [ ] Spec Section 4 (Middleware) → Task 7
- [ ] Spec Section 4.1 (Server-side Authorization) — handled by existing server action patterns (admin-actions.ts already exists)
- [ ] Spec Section 5 (Seed) → Task 8
- [ ] No placeholder TODOs in plan
- [ ] All file paths are exact
- [ ] All code snippets are complete
