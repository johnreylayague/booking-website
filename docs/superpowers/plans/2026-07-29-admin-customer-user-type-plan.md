# Admin, Staff, and Customer Roles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add role-based authorization (admin/staff/customer) to the auth system using better-auth. Admin and staff accounts created via seed only, customers via signup.

**Architecture:** One authentication system (Better Auth), one session, one user table. Separate login pages for admin (`/auth/admin/login`), staff (`/auth/staff/login`), and customer (`/auth/login`) — same auth, different authorization via `role` field.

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
| Route | `app/(public)/auth/staff/login/page.tsx` | Create |
| Component | `app/(public)/auth/staff/login/_components/staff-login-form.tsx` | Create |
| Middleware | `middleware.ts` | Create |
| Layout | `app/(protected)/admin/layout.tsx` | Modify (remove auth check) |
| Layout | `app/(protected)/staff/layout.tsx` | Create |
| Route rename | `app/(protected)/(customer)/` → `app/(protected)/customer/` | Rename |
| Layout | `app/(protected)/customer/layout.tsx` | Modify (remove auth check) |

---

## Task 1: Update `lib/auth.ts` — Add `role` to better-auth config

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

- [ ] **Step 2: Add `user.additionalFields.role` to auth config**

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
      role: {
        type: ["admin", "staff", "customer"] as const,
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
git commit -m "feat(auth): add role additionalField to better-auth config

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 2: Run better-auth migration to add `role` column

**Files:**
- None (runs Prisma migration)

- [ ] **Step 1: Run `npx auth migrate`**

Run: `npx auth migrate`
Expected: Migration runs and adds `role` column to `user` table

- [ ] **Step 2: Commit migration**

```bash
git add prisma/
git commit -m "chore(db): add role column to user table via better-auth migrate

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 3: Create `lib/dto/user.ts`

**Files:**
- Create: `lib/dto/user.ts`

- [ ] **Step 1: Create DTO file**

```typescript
export type RoleDTO = "admin" | "staff" | "customer";

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
}

export interface AdminUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}

export interface StaffUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}

export interface CustomerUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/dto/user.ts
git commit -m "feat(dto): add user DTOs (SessionUserDTO, AdminUserDTO, StaffUserDTO, RoleDTO)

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
import type {
  SessionUserDTO,
  AdminUserDTO,
  StaffUserDTO,
  CustomerUserDTO,
  RoleDTO,
} from "@/lib/dto/user";

/**
 * Type representing the user object from better-auth session.
 * role is included via additionalFields config.
 */
type BetterAuthUser = typeof auth.$Infer.Session.User;

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const user = session.user as BetterAuthUser;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
  };
}

export async function getAdminUserDTO(
  userId: string
): Promise<AdminUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, role: "admin" },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getStaffUserDTO(
  userId: string
): Promise<StaffUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, role: "staff" },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getCustomerUserDTO(
  userId: string
): Promise<CustomerUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, role: "customer" },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
    createdAt: user.createdAt.toISOString(),
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add data/user-dto.ts
git commit -m "feat(dal): add user DAL (getSessionUserDTO, getAdminUserDTO, getStaffUserDTO)

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 5: Create admin login page at `app/(public)/auth/admin/login/page.tsx`

**Files:**
- Create: `app/(public)/auth/admin/login/page.tsx`

- [ ] **Step 1: Create admin login page**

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

- [ ] **Step 2: Commit**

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

- [ ] **Step 1: Create admin login form**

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

- [ ] **Step 2: Commit**

```bash
git add app/(public)/auth/admin/login/_components/admin-login-form.tsx
git commit -m "feat(auth): add admin login form component

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 7: Create staff login page at `app/(public)/auth/staff/login/page.tsx`

**Files:**
- Create: `app/(public)/auth/staff/login/page.tsx`

- [ ] **Step 1: Create staff login page**

```typescript
import { StaffLoginForm } from "../_components/staff-login-form";

export default function StaffLoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Staff Login</h1>
          <p className="text-muted-foreground mt-1">
            Sign in to access the staff dashboard
          </p>
        </div>
        <StaffLoginForm />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add app/(public)/auth/staff/login/page.tsx
git commit -m "feat(auth): add staff login page route

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 8: Create `app/(public)/auth/staff/login/_components/staff-login-form.tsx`

**Files:**
- Create: `app/(public)/auth/staff/login/_components/staff-login-form.tsx`

Reference: `app/(public)/auth/admin/login/_components/admin-login-form.tsx`

- [ ] **Step 1: Create staff login form**

Same as admin login form but:
- Redirects to `/staff` on success instead of `/admin`
- Button text: "Login as Staff" instead of "Login as Admin"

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

export function StaffLoginForm() {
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

      router.push("/staff");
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
              placeholder="staff@example.com"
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
        {isPending ? "Logging in..." : "Login as Staff"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add app/(public)/auth/staff/login/_components/staff-login-form.tsx
git commit -m "feat(auth): add staff login form component

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 9: Create `middleware.ts` to protect `/admin/**`, `/staff/**`, and `/customer/**` routes

**Files:**
- Create: `middleware.ts` at project root

**Why middleware:** Runs BEFORE page renders — no flash of protected content. Single place for all route protection. Auth check happens at the edge, not in layout code.

- [ ] **Step 1: Create middleware**

```typescript
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

type BetterAuthUser = typeof auth.$Infer.Session.User;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect /admin/** routes — require admin role
  if (pathname.startsWith("/admin")) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      const loginUrl = new URL("/auth/admin/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const user = session.user as BetterAuthUser;
    if (user.role !== "admin") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // Protect /staff/** routes — require staff role
  if (pathname.startsWith("/staff")) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      const loginUrl = new URL("/auth/staff/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const user = session.user as BetterAuthUser;
    if (user.role !== "staff") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // Protect /customer/** routes — require session only (any authenticated user)
  if (pathname.startsWith("/customer")) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/staff/:path*", "/customer/:path*"],
};
```

- [ ] **Step 2: Rename `(customer)` route group to `customer`**

Rename `app/(protected)/(customer)/` → `app/(protected)/customer/`

URL changes:
- `/bookings` → `/customer/bookings`
- `/checkout` → `/customer/checkout`
- `/booking/confirmation` → `/customer/booking/confirmation`
- `/profile` → `/customer/profile`

- [ ] **Step 3: Update admin layout to remove redundant auth check**

Read `app/(protected)/admin/layout.tsx` and update:

```typescript
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Auth and role check is handled by middleware
  // Middleware redirects to /auth/admin/login if not authenticated
  // Middleware redirects to / if authenticated but not admin

  return (
    <div className="flex min-h-screen">
      <AdminSidebar />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

- [ ] **Step 4: Create staff layout**

Create `app/(protected)/staff/layout.tsx`:

```typescript
export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Auth and role check is handled by middleware

  return (
    <div className="flex min-h-screen">
      {/* TODO: Add staff sidebar when staff UI is implemented */}
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

- [ ] **Step 5: Remove layout auth check from customer layout**

Read `app/(protected)/customer/layout.tsx` and update to remove the `getSession()` + redirect block:

```typescript
export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Auth check is handled by middleware
  // Middleware redirects to /auth/login if not authenticated

  return (
    <div className="flex min-h-screen">
      {/* TODO: Add customer sidebar/nav when implemented */}
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add middleware.ts app/(protected)/admin/layout.tsx app/(protected)/staff/layout.tsx app/(protected)/customer/
git commit -m "feat(middleware): protect /admin, /staff, and /customer routes

- Add middleware that verifies session and role before page renders
- Simplify admin layout (middleware handles auth)
- Add staff layout (middleware handles auth)
- Move (customer) route group to /customer URL prefix
- Remove layout-level auth check from customer layout

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Task 10: Update `prisma/seed.ts` to add admin and staff users

**Files:**
- Modify: `prisma/seed.ts`

- [ ] **Step 1: Read current seed.ts**

Check where test user is created. Add admin and staff user creation.

- [ ] **Step 2: Add admin user creation**

Add after test user creation:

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
      role: "admin",
    },
  });

  const { hashPassword } = await import("better-auth/crypto");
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

- [ ] **Step 3: Add staff user creation**

Add after admin user creation:

```typescript
// 4c. Create staff user
// Requires STAFF_EMAIL and STAFF_PASSWORD env vars — no fallback values
const staffEmail = process.env.STAFF_EMAIL;
const staffPassword = process.env.STAFF_PASSWORD;

if (!staffEmail || !staffPassword) {
  throw new Error("STAFF_EMAIL and STAFF_PASSWORD env vars are required");
}

if (!(await prisma.user.findUnique({ where: { email: staffEmail } }))) {
  const staff = await prisma.user.create({
    data: {
      email: staffEmail,
      name: "Staff",
      role: "staff",
    },
  });

  const { hashPassword } = await import("better-auth/crypto");
  const { generateId } = await import("@better-auth/core/utils/id");

  await prisma.account.create({
    data: {
      id: generateId(),
      userId: staff.id,
      accountId: staff.email,
      providerId: "credential",
      password: await hashPassword(staffPassword),
    },
  });

  console.log(`Staff user created: ${staffEmail} / ${staffPassword}`);
}
```

- [ ] **Step 4: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(seed): add admin and staff user creation with role field

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Self-Review Checklist

- [ ] Spec Section 1 (Database Migration) → Task 1, 2
- [ ] Spec Section 2 (Auth Routes - admin) → Task 5, 6
- [ ] Spec Section 2 (Auth Routes - staff) → Task 7, 8
- [ ] Spec Section 3.1 (DTO Layer) → Task 3
- [ ] Spec Section 3.2 (DAL Layer) → Task 4
- [ ] Spec Section 4 (Middleware) → Task 9
- [ ] Spec Section 5 (Seed) → Task 10
- [ ] No placeholder TODOs in plan
- [ ] All file paths are exact
- [ ] All code snippets are complete
- [ ] Role field used consistently (not userType)
- [ ] All 3 roles covered (admin, staff, customer)
- [ ] Middleware checks role (not just session cookie) for admin/staff
- [ ] Middleware checks session only for customer routes
- [ ] Admin layout updated to remove redundant auth check
- [ ] Staff layout created (middleware handles auth)
- [ ] Customer layout updated to remove redundant auth check
- [ ] `(customer)` route group renamed to `customer` (URLs shift to `/customer/**`)
- [ ] Middleware matcher includes `/customer/:path*`
