# AI Implementation Prompt

> **NOTE:** This is a desired-state implementation guide. The authentication system needs to be created following the patterns below.

You are a senior Full Stack Engineer specializing in Next.js 16, React 19, TypeScript, Prisma, MariaDB, and shadcn/ui.

# Objective

Implement the Authentication system at:

`app/(main)/auth`

Follow the existing project architecture and coding conventions. The implementation must be production-ready, reusable, type-safe, and maintainable.

---

# Dev Server

The dev server is running on port 3001:

```bash
npm run dev -- -p 3001
```

---

# Project Stack

- **Framework:** Next.js 16.2.10 (App Router)
- **Language:** TypeScript
- **Database:** Prisma ORM using `@prisma/adapter-mariadb`
- **Database Engine:** MariaDB
- **UI:** shadcn/ui + Radix UI
- **Styling:** Tailwind CSS v4
- **Forms:** React Hook Form + Zod validation
- **Testing:** Playwright E2E
- **Fonts:** Geist, Geist Mono, Syne

Utilities:

- `lib/prisma.ts`
- `lib/queries/*`
- `lib/actions/*`
- `lib/schemas/*`
- `lib/types.ts`
- `lib/utils.ts`
- `lib/auth-context.tsx`
- `app/(main)/auth/page.tsx`

---

# Existing Architecture

## Routes

```text
app/
  (main)/
    auth/
```

## Data Layer

```text
lib/
  prisma.ts
  auth-context.tsx (mock implementation)
  queries/
  actions/
  schemas/
  types.ts
  utils/
```

## Current Auth State

There is currently a **mock auth implementation** that must be **REMOVED and replaced**:

- `lib/auth-context.tsx` contains mock login/signup/logout functions — **DELETE and replace with Better Auth**
- `app/(main)/auth/page.tsx` contains the login/signup UI forms — **UPDATE form handlers to use real auth**
- No real authentication is happening — functions just `console.log`

**Actions Required:**

- **REMOVE** mock `lib/auth-context.tsx` implementation entirely
- **REPLACE** with Better Auth implementation
- **UPDATE** `app/(main)/auth/page.tsx` form handlers
- Add password hashing to Profile table
- Implement real login/signup/logout flows

---

# Authentication

## Stack

- **Library:** Better Auth (`better-auth`)
- **Adapter:** `@better-auth/prisma-adapter`
- **Password Hashing:** bcryptjs (overrides Better Auth's default scrypt)
- **Session:** Better Auth built-in session management with cookies

## Packages to Install

```bash
npm install better-auth @better-auth/prisma-adapter bcryptjs
npm install -D @types/bcryptjs
```

## Database

### Profile Table Changes

Add two fields to the existing `Profile` model in `prisma/schema.prisma`:

```prisma
model Profile {
  id             Int            @id @default(autoincrement())
  uuid           String         @unique @default(uuid())
  fullName       String
  email          String         @unique
  phoneNumber    String?
  password       String?        // Hashed password, nullable for OAuth migration
  emailVerified  DateTime?     // Email verification timestamp
  profileStatus  ProfileStatus  @relation(fields: [profileStatusId], references: [id])
  profileStatusId Int
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt

  @@index([profileStatusId])
  @@map("profile")
}
```

### Migration Steps

1. Run `npx prisma migrate dev --name add_password_and_email_verified_to_profile`
2. Apply the migration
3. Regenerate Prisma client: `npx prisma generate`

---

# Requirements

## Implement Authentication Flow

### 1. Better Auth Configuration (`lib/auth.ts`)

Create new file with Better Auth setup:

```typescript
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import * as bcrypt from "bcryptjs";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),
  emailAndPassword: {
    enabled: true,
    password: {
      hash: async (password: string) => {
        return bcrypt.hash(password, 12);
      },
      verify: async (password: string, hash: string) => {
        return bcrypt.compare(password, hash);
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // Update session every 24 hours
  },
});
```

### 2. Auth API Route (`app/api/auth/[...betterauth]/route.ts`)

Create Better Auth API route (required for cookie-based sessions):

```typescript
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

### 3. Auth Schema (`lib/schemas/auth-schema.ts`)

Create Zod schema for login and signup:

```typescript
import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const signupSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().optional(),
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type SignupFormData = z.infer<typeof signupSchema>;

export type AuthFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

### 4. Auth Server Actions (`lib/actions/auth-actions.ts`)

Create Server Actions for login, signup, and logout:

```typescript
"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loginSchema, signupSchema } from "@/lib/schemas/auth-schema";

export async function signup(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name"),
    phone: formData.get("phone"),
  };

  const result = signupSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const { email, password, name, phone } = result.data;

  // Check if email already exists
  const existing = await prisma.profile.findUnique({ where: { email } });
  if (existing) {
    return { errors: { email: ["Email already exists"] } };
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 12);

  // Get active profile status
  const activeStatus = await prisma.profileStatus.findUnique({
    where: { name: "active" },
  });

  if (!activeStatus) {
    return { message: "Active profile status not found" };
  }

  // Create profile
  await prisma.profile.create({
    data: {
      fullName: name,
      email,
      phoneNumber: phone || null,
      password: hashedPassword,
      profileStatusId: activeStatus.id,
    },
  });

  // Sign in using Better Auth's API
  await auth.api.signInEmailPassword({
    body: { email, password },
    headers: await headers(),
  });

  revalidatePath("/");
  return { message: "Account created successfully", success: true };
}

export async function login(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
  };

  const result = loginSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const { email, password } = result.data;

  try {
    await auth.api.signInEmailPassword({
      body: { email, password },
      headers: await headers(),
    });
  } catch {
    return { errors: { email: ["Invalid email or password"] } };
  }

  revalidatePath("/");
  return { message: "Logged in successfully", success: true };
}

export async function logout(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  });
  revalidatePath("/");
}
```

**Note:** Add `import * as bcrypt from "bcryptjs";` at the top of `auth-actions.ts`.

### 4. Update Auth Context (`lib/auth-context.tsx`)

Replace mock implementation with Better Auth client (reads session, uses Server Actions for mutations):

```typescript
"use client";

import { createContext, useContext, ReactNode } from "react";
import { useSession } from "better-auth/react";
import { login, signup, logout } from "@/lib/actions/auth-actions";

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "user" | "admin";
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: typeof login;
  signup: typeof signup;
  logout: typeof logout;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: session, isLoading } = useSession();

  const user = session?.user
    ? {
        id: session.user.id,
        name: session.user.name || "",
        email: session.user.email,
        phone: session.user.phone || "",
        role: "user" as const,
      }
    : null;

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
```

### 5. Auth Page Forms (`app/(main)/auth/page.tsx`)

Follow the same React Hook Form pattern as `app/admin/courts/_components/add-court-form.tsx`.

Key patterns:
- `"use client"` directive
- `useForm` with `zodResolver`
- `Controller` component for each field
- `useTransition` for async: `const [isPending, startTransition] = useTransition()`
- `handleSubmit` callback receives typed data
- Convert to FormData: `Object.entries(data).forEach(([key, value]) => formData.set(key, value))`
- Server errors via `setError(field, { message, type: 'server' })`
- Use `Field`, `FieldLabel`, `FieldError` from `components/ui/field.tsx`
- Loading state via `disabled={isPending}` on submit button

**Login form:**
```typescript
"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { loginSchema, type LoginFormData } from "@/lib/schemas/auth-schema";
import { login } from "@/lib/actions/auth-actions";
import { useAuth } from "@/lib/auth-context";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { showFormError } from "@/lib/utils/toast-utils";

export function LoginForm() {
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

  const onSubmit = handleSubmit(async (data: LoginFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });

      const result = await login(formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(" "));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof LoginFormData, { message, type: "server" });
            });
          }
        });
        return;
      }

      router.push("/");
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
            <Input {...field} id={field.name} type="email" placeholder="email@example.com" />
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
            <Input {...field} id={field.name} type="password" placeholder="Password" />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Button type="submit" disabled={isPending}>
        {isPending ? "Logging in..." : "Login"}
      </Button>
    </form>
  );
}
```

**Signup form:** Similar structure with `SignupFormData`, `signupSchema`, and additional `name` and `phone` fields.

---

# Data Flow

## Login Flow
```
User submits login form (Server Action)
  └─ login(formData)
       └─ auth.api.signInEmailPassword({ body: { email, password }, headers })
            └─ Better Auth validates credentials against hashed password
                 └─ Session created (HTTP-only cookie)
                      └─ Redirect to "/"
```

## Signup Flow
```
User submits signup form (Server Action)
  └─ signup(formData)
       └─ Check email uniqueness
            └─ bcrypt.hash(password, 12)
                 └─ prisma.profile.create()
                      └─ auth.api.signInEmailPassword({ body: { email, password }, headers })
                           └─ Session created
                                └─ Redirect to "/"
```

## Logout Flow
```
User clicks logout (Server Action)
  └─ logout()
       └─ auth.api.signOut({ headers })
            └─ Session destroyed, cookie cleared
                 └─ Redirect to "/"
```

---

# Security

| Concern | Implementation |
|---------|---------------|
| Password hashing | bcrypt with cost factor 12 |
| Session storage | HTTP-only cookies (Better Auth default) |
| Session expiry | 7 days, with 24-hour sliding window |
| Email uniqueness | Enforced at DB level with unique constraint |
| SQL injection | Prisma parameterized queries |

---

# Toast Notifications

Reuse existing helpers in:

`lib/utils/toast-utils.ts`

Rules:

- Reuse existing helpers whenever possible
- Follow the same implementation style
- Do **NOT** call `toast.success()` or `toast.error()` directly inside components

---

# Forms

Use React Hook Form with Zod validation:

- `useForm` with `zodResolver` from `@hookform/resolvers/zod`
- `Controller` component for controlled inputs
- `useTransition` for async operations
- `handleSubmit` callback receives typed form data
- Convert to FormData for Server Actions
- Display field errors via `FieldError` component
- Loading state via `disabled={isPending}` on submit button

---

# MCP Usage

Read `.mcp.json` first.

Use:

- MySQL MCP
- Prisma MCP
- shadcn MCP
- Next.js MCP
- MiniMax MCP

---

# Uncertainty & Research Policy

When uncertain or less than **95% confident**:

1. Never guess.
2. Use the MiniMax MCP to search the web.
3. Verify with official documentation.
4. Prefer official docs for Next.js, React, Prisma, MariaDB, shadcn/ui, Tailwind CSS, Radix UI, TypeScript, Zod, and Better Auth.
5. If MCP tools are incomplete or fail, use MiniMax MCP before proceeding.
6. Cite reasons for non-obvious implementation decisions.

**General Rule:** *When in doubt, search first. Never guess.*

---

# Code Quality

- Follow SOLID principles.
- Production-ready.
- Modular.
- Reusable.
- Strict TypeScript.
- Avoid duplication.
- Match the existing folder structure.
- Prefer smaller, focused files over large ones.

---

# Deliverables

For every modified file:

- Explain why it was changed.
- Explain how it integrates with the project.

Summarize:

- Database changes (Prisma migration)
- Prisma schema updates (password, emailVerified fields)
- Better Auth configuration
- Auth Server Actions
- Auth context updates
- Assumptions
- Recommendations

Never invent database fields, APIs, or framework behavior. Always inspect first using the available MCP tools.

---

# Code Pattern References

Use these exact files as templates. Do not deviate from the established patterns.

## Better Auth Configuration Pattern

**File:** `lib/auth.ts`

Key patterns:
- Import `betterAuth` from `better-auth` and `prismaAdapter` from `better-auth/adapters/prisma`
- Use `bcryptjs` for password hashing with cost factor 12 (overrides Better Auth's default scrypt)
- Configure session with `expiresIn` and `updateAge`
- Export `auth` instance for use in API routes

Example:
```typescript
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import * as bcrypt from "bcryptjs";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "mysql" }),
  emailAndPassword: {
    enabled: true,
    password: {
      hash: async (password: string) => bcrypt.hash(password, 12),
      verify: async (password: string, hash: string) => bcrypt.compare(password, hash),
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
});
```

## Auth API Route Pattern

**File:** `app/api/auth/[...betterauth]/route.ts`

Key patterns:
- Import `auth` from `@/lib/auth`
- Import `toNextJsHandler` from `better-auth/next-js`
- Export `GET` and `POST` from `toNextJsHandler(auth)`

Example:
```typescript
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

## Server Action Pattern (Auth)

**File:** `lib/actions/auth-actions.ts`

Key patterns:
- `"use server"` directive at top
- Export functions: `login`, `signup`, `logout`
- Use `auth.api.signInEmailPassword()` and `auth.api.signOut()` from Better Auth
- Pass `headers()` from Next.js to Better Auth API calls
- Return state object with `errors`, `message`, or `success` properties
- Use Zod schema validation with `schema.safeParse(rawData)`
- Return `{ errors: z.flattenError(result.error).fieldErrors }` on validation failure
- Use `revalidatePath()` after successful mutations
- Check for existing email before creating user

Example:
```typescript
"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { signupSchema } from "@/lib/schemas/auth-schema";

export async function signup(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name"),
    phone: formData.get("phone"),
  };

  const result = signupSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  // ... create profile and sign in
  await auth.api.signInEmailPassword({
    body: { email, password },
    headers: await headers(),
  });

  revalidatePath("/");
  return { message: "Account created successfully", success: true };
}
```

## Auth Context Pattern

**File:** `lib/auth-context.tsx`

Key patterns:
- Use `useSession` from `better-auth/react` to read session
- Import `login`, `signup`, `logout` from Server Actions
- Pass Server Action functions directly to context
- No need for client-side signIn/signOut calls

## Auth Page Form Pattern

**File:** `app/(main)/auth/page.tsx`

**NOTE:** Follow the same React Hook Form pattern as `app/admin/courts/_components/add-court-form.tsx`.

Key patterns:
- `"use client"` directive
- `useForm` with `zodResolver` from `@hookform/resolvers/zod`
- `Controller` component for each field
- `useTransition` for async: `const [isPending, startTransition] = useTransition()`
- `handleSubmit` callback receives typed data
- Convert to FormData: `Object.entries(data).forEach(([key, value]) => formData.set(key, value))`
- Server errors via `setError(field, { message, type: 'server' })`
- Use `Field`, `FieldLabel`, `FieldError` from `components/ui/field.tsx`
- Loading state via `disabled={isPending}` on submit button

Example:
```tsx
<Controller
  name="email"
  control={control}
  render={({ field, fieldState }) => (
    <Field orientation="vertical" data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor={field.name}>Email</FieldLabel>
      <Input {...field} id={field.name} type="email" placeholder="email@example.com" />
      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
    </Field>
  )}
/>
```

## Playwright Test Pattern

The Playwright server runs on port 3001 (`http://localhost:3001`).

**File:** `tests/auth.spec.ts`

**Auth page:** `app/(main)/auth/page.tsx`

Auth form fields:
| Field | Input Name |
|-------|------------|
| Email | `email` |
| Password | `password` |
| Name | `name` (signup only) |
| Phone | `phone` (signup only) |

**Test to implement:**
```typescript
test('Login with valid credentials redirects user', async ({ page }) => {
  await page.goto('/auth');

  // Fill login form using name attribute
  await page.locator('input[name="email"]').fill('test@example.com');
  await page.locator('input[name="password"]').fill('password123');

  // Submit form
  await page.locator('button[type="submit"]').first().click();

  // Should redirect away from /auth
  await expect(page).not.toHaveURL(/.*\/auth/);
});

test('Signup with existing email shows field error', async ({ page }) => {
  await page.goto('/auth?tab=signup');

  // Fill signup form with existing email using name attribute
  await page.locator('input[name="name"]').fill('Test User');
  await page.locator('input[name="email"]').fill('existing@example.com');
  await page.locator('input[name="password"]').fill('password123');
  await page.locator('input[name="phone"]').fill('09123456789');

  // Submit
  await page.locator('button[type="submit"]').first().click();

  // Should show field-level error under email input
  await expect(page.locator('text=Email already exists')).toBeVisible();
});

test('Login with invalid email shows validation error', async ({ page }) => {
  await page.goto('/auth');

  // Fill with invalid email
  await page.locator('input[name="email"]').fill('not-an-email');
  await page.locator('input[name="password"]').fill('password123');

  // Submit
  await page.locator('button[type="submit"]').first().click();

  // Should show validation error
  await expect(page.locator('text=Invalid email address')).toBeVisible();
});
```

# Testing Checklist

- [ ] Login with correct credentials redirects user
- [ ] Login with wrong password shows error message
- [ ] Signup creates Profile record with hashed password (not plain text)
- [ ] Signup with existing email shows error
- [ ] Logout clears session and redirects
- [ ] Protected routes redirect to /auth when unauthenticated
- [ ] Session persists across page refreshes
- [ ] Session expires after 7 days of inactivity
