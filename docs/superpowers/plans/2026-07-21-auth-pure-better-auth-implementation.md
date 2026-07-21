# Auth Pure Better-Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplify the auth implementation to use better-auth's built-in password hashing and session management with server-side actions only. Remove custom bcrypt password handlers and replace the client-side session hook with a server-action-based approach.

**Architecture:** Three files change: `lib/auth.ts` strips out bcrypt handlers, `lib/actions/auth-actions.ts` replaces manual password logic with direct `auth.api` calls and adds a `getSession` server action, and `lib/auth-context.tsx` replaces the `createAuthClient().useSession()` hook with a `useEffect` that calls the `getSession` server action.

**Tech Stack:** Next.js 16, Better Auth, Prisma + MariaDB, React Hooks

---

## File Map

| File | Change |
|------|--------|
| `lib/auth.ts` | Remove bcrypt `password.hash`/`password.verify` overrides |
| `lib/actions/auth-actions.ts` | Simplify `signup`, `login`; add `getSession` |
| `lib/auth-context.tsx` | Replace `authClient.useSession()` with `getSession()` in `useEffect` |

---

## Tasks

### Task 1: Simplify `lib/auth.ts` — Remove bcrypt password handlers

**Files:**
- Modify: `lib/auth.ts`

- [ ] **Step 1: Remove bcrypt import and password hash/verify overrides**

```typescript
import { betterAuth } from "better-auth"
import { prismaAdapter } from "@better-auth/prisma-adapter"
import { prisma } from "@/lib/prisma"

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),
  emailAndPassword: {
    enabled: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  user: {
    modelName: "Profile",
    fields: {
      name: "fullName",
      emailVerified: "emailVerified",
    },
  },
})
```

**Before editing, verify the file still looks like:**
```typescript
import { betterAuth } from "better-auth"
import { prismaAdapter } from "@better-auth/prisma-adapter"
import { prisma } from "@/lib/prisma"
import * as bcrypt from "bcryptjs"

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),
  emailAndPassword: {
    enabled: true,
    password: {
      hash: async (password: string) => {
        return bcrypt.hash(password, 12)
      },
      verify: async (data: { hash: string; password: string }) => {
        return bcrypt.compare(data.password, data.hash)
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  user: {
    modelName: "Profile",
    fields: {
      name: "fullName",
      emailVerified: "emailVerified",
    },
  },
})
```

- [ ] **Step 2: Verify file is correct**

Read `lib/auth.ts` and confirm:
- No `import * as bcrypt from "bcryptjs"`
- No `password.hash` override
- No `password.verify` override
- `emailAndPassword: { enabled: true }` is the only config under `emailAndPassword`

- [ ] **Step 3: Commit**

```bash
git add lib/auth.ts
git commit -m "refactor(auth): remove custom bcrypt password handlers, use better-auth defaults"
```

---

### Task 2: Simplify `lib/actions/auth-actions.ts`

**Files:**
- Modify: `lib/actions/auth-actions.ts`

- [ ] **Step 1: Replace the entire file with the simplified version**

The new `lib/actions/auth-actions.ts`:

```typescript
"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { loginSchema, signupSchema, type AuthFormState } from "@/lib/schemas/auth-schema"

export async function signup(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name"),
    phone: formData.get("phone"),
  }

  const result = signupSchema.safeParse(rawData)
  if (!result.success) {
    const flat = z.flattenError(result.error)
    return {
      errors: flat.fieldErrors,
      ...(flat.formErrors.length ? { formErrors: flat.formErrors } : {}),
    }
  }

  const { email, password, name, phone } = result.data

  try {
    const { user } = await auth.api.signUp.email({
      body: { email, password, name },
      headers: await headers(),
    })

    if (phone && user?.id) {
      await prisma.profile.update({
        where: { id: user.id },
        data: { phoneNumber: phone },
      })
    }

    revalidatePath("/")
    return { message: "Account created successfully", success: true }
  } catch (error) {
    return { errors: { email: ["Failed to create account"] } }
  }
}

export async function login(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
  }

  const result = loginSchema.safeParse(rawData)
  if (!result.success) {
    const flat = z.flattenError(result.error)
    return {
      errors: flat.fieldErrors,
      ...(flat.formErrors.length ? { formErrors: flat.formErrors } : {}),
    }
  }

  const { email, password } = result.data

  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    })
  } catch {
    return { errors: { email: ["Invalid email or password"] } }
  }

  revalidatePath("/")
  return { message: "Logged in successfully", success: true }
}

export async function logout(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  })
  revalidatePath("/")
}

export async function getSession() {
  return await auth.api.getSession({
    headers: await headers(),
  })
}
```

**Changes from current file:**
- Removed `import * as bcrypt from "bcryptjs"`
- Removed `ProfileStatusName` import
- Removed all manual password verification and `bcrypt.compare` in `login()`
- Removed manual `prisma.profile.create()` + `prisma.account.create()` in `signup()`
- Added `getSession()` server action

- [ ] **Step 2: Verify file is correct**

Read `lib/actions/auth-actions.ts` and confirm:
- No `bcrypt` import
- `login()` has no `bcrypt.compare` call
- `signup()` has no `bcrypt.hash` call
- `signup()` captures `{ user }` from `auth.api.signUp.email()` and calls `prisma.profile.update()` for phone
- `getSession()` is present and calls `auth.api.getSession()`

- [ ] **Step 3: Commit**

```bash
git add lib/actions/auth-actions.ts
git commit -m "refactor(auth): use better-auth api directly, remove manual password verification"
```

---

### Task 3: Refactor `lib/auth-context.tsx` to use server session

**Files:**
- Modify: `lib/auth-context.tsx`

- [ ] **Step 1: Replace the entire file with the server-session version**

```typescript
"use client"

import { createContext, useContext, ReactNode, useState, useEffect } from "react"
import { getSession } from "@/lib/actions/auth-actions"
import { login, signup, logout } from "@/lib/actions/auth-actions"

interface User {
  id: string
  name: string
  email: string
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: typeof login
  signup: typeof signup
  logout: typeof logout
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    getSession().then((session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          name: session.user.name || "",
          email: session.user.email,
        })
      } else {
        setUser(null)
      }
      setIsLoading(false)
    })
  }, [])

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
```

**Changes from current file:**
- Removed `import { createAuthClient } from "better-auth/react"`
- Removed `authClient` instance
- Replaced `authClient.useSession()` with `getSession()` called in `useEffect`
- `User` type no longer has `phone` or `role` fields

- [ ] **Step 2: Verify file is correct**

Read `lib/auth-context.tsx` and confirm:
- No `createAuthClient` import
- No `authClient` variable
- `useEffect` calls `getSession()` from `@/lib/actions/auth-actions`
- `User` interface has only `id`, `name`, `email`

- [ ] **Step 3: Commit**

```bash
git add lib/auth-context.tsx
git commit -m "refactor(auth): replace client session hook with server action"
```

---

### Task 4: Verify end-to-end

**Files:**
- None (verification only)

- [ ] **Step 1: Run the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Run auth tests**

```bash
npx playwright test tests/auth.spec.ts
```

- [ ] **Step 3: Check for any runtime errors**

Open the Next.js dev server URL in browser or check the terminal output for errors related to:
- `lib/auth.ts` — better-auth initialization
- Login form submission
- Signup form submission
- Session persistence

- [ ] **Step 4: Commit final verification**

```bash
git add -A
git commit -m "chore: verify auth migration"
```

---

## Spec Coverage Check

| Spec Requirement | Task |
|------------------|------|
| Remove bcrypt password handlers from `lib/auth.ts` | Task 1 |
| Simplify `signup()` to use `auth.api.signUp.email()` + phone update | Task 2 |
| Simplify `login()` to use `auth.api.signInEmail()` | Task 2 |
| `logout()` unchanged | Task 2 |
| Add `getSession()` server action | Task 2 |
| Replace `authClient.useSession()` with `getSession()` in `useEffect` | Task 3 |
| Remove `createAuthClient` import and instance | Task 3 |
| Remove `phone` and `role` from `User` type | Task 3 |
| End-to-end verification | Task 4 |

---

## Self-Review

- **Placeholder scan:** No TBD/TODO in any step. All code is concrete.
- **Type consistency:** `User` type in `auth-context.tsx` matches the `session.user` shape returned by `auth.api.getSession()`. `AuthFormState` type name is consistent across `auth-actions.ts` and `auth-schema.ts`.
- **Spec coverage:** All spec requirements have corresponding tasks.
- **Granularity:** Each task is 2-3 steps with specific code changes and verification commands.
