# Auth Migration: Pure Better-Auth with Server Actions

**Date:** 2026-07-21
**Goal:** Simplify auth implementation to use better-auth's built-in password hashing and session management with server-side actions only (no client-side auth callbacks).

---

## Overview

Replace manual bcrypt password handling and client-side session hooks with better-auth's native `auth.api` server-side methods. The client never calls `authClient.signIn()` or `authClient.signUp()` directly — all auth flows go through server actions.

---

## Changes

### 1. `lib/auth.ts` — Remove custom bcrypt password handlers

**Before:** Custom `password.hash` and `password.verify` using bcrypt
**After:** Use better-auth's default internal hashing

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
    expiresIn: 60 * 60 * 24 * 7,   // 7 days
    updateAge: 60 * 60 * 24,        // 24 hours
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

**Removed:**
- `import * as bcrypt from "bcryptjs"`
- `password.hash` override
- `password.verify` override

### 2. `lib/actions/auth-actions.ts` — Simplify to direct better-auth calls

Replace manual password verification with direct better-auth API calls.

#### `signup()` — Use `auth.api.signUp.email()`

```typescript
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

    // Update phone via prisma — better-auth does not store phone in Profile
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
```

**Removed:**
- Manual `prisma.profile.findUnique()` check
- Manual `prisma.profile.create()` call
- Manual `prisma.account.create()` call
- Manual `bcrypt.hash()` call

#### `login()` — Use `auth.api.signInEmail()`

```typescript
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
```

**Removed:**
- Manual `prisma.profile.findUnique()` query
- Manual password comparison via bcrypt
- Manual `auth.api.signInEmail()` call wrapped in try/catch with manual session creation fallback

#### `logout()` — Unchanged

```typescript
export async function logout(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  })
  revalidatePath("/")
}
```

### 3. `lib/auth-context.tsx` — Replace client session hook with server session

Since client-side auth callbacks are not used, replace `createAuthClient().useSession()` with a server-action-based session fetch.

**New approach:** A server action `getSession()` exposes session data; the context provider fetches it on mount.

#### `lib/actions/auth-actions.ts` — Add `getSession()` action

```typescript
export async function getSession() {
  const session = await auth.api.getSession({
    headers: await headers(),
  })
  return session
}
```

#### `lib/auth-context.tsx` — Refactor to use server session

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

**Changes:**
- Removed `createAuthClient` import and `authClient` instance
- Replaced `authClient.useSession()` (client hook) with `getSession()` server action called in `useEffect`
- Simplified `User` type — removed `phone` and `role` (role not implemented in better-auth yet)

### 4. `app/api/auth/[...betterauth]/route.ts` — No changes needed

Already correct.

---

## Files Affected

| File | Change |
|------|--------|
| `lib/auth.ts` | Remove bcrypt password handlers |
| `lib/actions/auth-actions.ts` | Simplify signup/login, add getSession |
| `lib/auth-context.tsx` | Replace client hook with server session |

---

## Out of Scope

- Role/admin logic
- Social providers
- Two-factor authentication
- Database migration (existing `Account` records created manually are compatible with better-auth's adapter)

---

## Verification

After implementation:
1. Register a new user — should create profile via better-auth adapter automatically
2. Login with correct credentials — should succeed and create session
3. Login with wrong password — should return error, no session created
4. Logout — session should be cleared
5. Protected routes — should redirect to login when no session
