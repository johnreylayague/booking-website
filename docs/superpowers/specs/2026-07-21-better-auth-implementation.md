# Better Auth Implementation Guide

**Date:** 2026-07-21
**Source:** [https://better-auth.com/docs/basic-usage](https://better-auth.com/docs/basic-usage)
**Stack:** Next.js 16 + Better Auth + Prisma + MariaDB

---

## Overview

Better Auth is a framework-agnostic authentication framework supporting email/password, social providers, and 2FA. This guide covers email + password auth with server actions.

---

## Server Configuration

```typescript
// lib/auth.ts
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { prisma } from "@/lib/prisma"

export const auth = betterAuth({
    emailAndPassword: {
        enabled: true,
        autoSignIn: true  // Optional: auto sign in after registration
    },
    database: prismaAdapter(prisma, {
        provider: "mysql"
    })
})
```

---

## API Route Handler

```typescript
// app/api/auth/[...betterauth]/route.ts
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

export const { GET, POST } = toNextJsHandler(auth)
```

---

## Server Actions

Better Auth provides `auth.api` methods for server-side operations.

### Sign In (Server)

```typescript
// lib/actions/auth-actions.ts
"use server"

import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"

export async function login(formData: FormData) {
    const email = formData.get("email") as string
    const password = formData.get("password") as string

    try {
        await auth.api.signInEmail({
            body: { email, password },
            headers: await headers()
        })
        revalidatePath("/")
        return { success: true }
    } catch (error) {
        return { error: "Invalid credentials" }
    }
}
```

### Sign Up (Server)

```typescript
"use server"

import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"

export async function signup(formData: FormData) {
    const email = formData.get("email") as string
    const password = formData.get("password") as string
    const name = formData.get("name") as string

    try {
        // Create user in database
        await prisma.user.create({
            data: { email, name, emailVerified: false }
        })

        // Sign in
        await auth.api.signInEmail({
            body: { email, password },
            headers: await headers()
        })

        revalidatePath("/")
        return { success: true }
    } catch (error) {
        return { error: "Failed to create account" }
    }
}
```

### Sign Out (Server)

```typescript
export async function logout() {
    await auth.api.signOut({
        headers: await headers()
    })
    revalidatePath("/")
}
```

### Get Session (Server)

```typescript
import { auth } from "@/lib/auth"
import { headers } from "next/headers"

export async function getSession() {
    const session = await auth.api.getSession({
        headers: await headers()
    })
    return session
}
```

---

## Client Configuration

```typescript
// lib/auth-client.ts
import { createAuthClient } from "better-auth/client"

export const authClient = createAuthClient({
    baseURL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
})
```

---

## Client Usage

### Session Hook

```typescript
"use client"

import { authClient } from "@/lib/auth-client"

const { data: session, isPending, error, refetch } = authClient.useSession()
```

### Session Method (one-time fetch)

```typescript
const { data: session, error } = await authClient.getSession()
```

### Sign Out

```typescript
await authClient.signOut()

// With callback
await authClient.signOut({
    fetchOptions: {
        onSuccess: () => {
            router.push("/login")
        }
    }
})
```

---

## Sign Up Flow (Client-Side Callbacks)

```typescript
const { data, error } = await authClient.signUp.email({
    email,
    password,
    name,
    callbackURL: "/dashboard"
}, {
    onRequest: (ctx) => {
        // loading state
    },
    onSuccess: (ctx) => {
        // redirect
    },
    onError: (ctx) => {
        alert(ctx.error.message)
    }
})
```

---

## Sign In Flow (Client-Side Callbacks)

```typescript
const { data, error } = await authClient.signIn.email({
    email,
    password,
    callbackURL: "/dashboard",
    rememberMe: false
}, {
    onRequest: (ctx) => { /* loading */ },
    onSuccess: (ctx) => { /* redirect */ },
    onError: (ctx) => { /* show error */ }
})
```

---

## Social Sign-On

### Server Configuration

```typescript
export const auth = betterAuth({
    socialProviders: {
        github: {
            clientId: process.env.GITHUB_CLIENT_ID!,
            clientSecret: process.env.GITHUB_CLIENT_SECRET!
        }
    }
})
```

### Client Usage

```typescript
await authClient.signIn.social({
    provider: "github",
    callbackURL: "/dashboard",
    errorCallbackURL: "/error",
    newUserCallbackURL: "/welcome",
    disableRedirect: true
})
```

---

## Two-Factor Authentication

### Server Configuration

```typescript
import { twoFactor } from "better-auth/plugins"

export const auth = betterAuth({
    plugins: [twoFactor()]
})
```

### Client Methods

```typescript
await authClient.twoFactor.enable({ password })
await authClient.twoFactor.disable({ password })
await authClient.twoFactor.verifyTOTP({ code: "123456", trustDevice: true })
```

---

## Database Setup

Run the migration command to generate required tables:

```bash
npx auth generate
# or
npx auth migrate
```

This creates the necessary models: `User`, `Session`, `Account`, `Verification`

---

## Key Differences: Server Actions vs Client Callbacks

| Aspect | Server Actions | Client Callbacks |
|--------|---------------|------------------|
| Location | `@/lib/actions/*.ts` | React components |
| Headers | Required (`await headers()`) | Not needed |
| Redirect | Manual (`revalidatePath`) | Built-in (`callbackURL`) |
| Error handling | Return object | `onError` callback |
| Use case | Server-side forms | Client-side interactions |

---

## Dependencies

```bash
npm install better-auth @better-auth/prisma-adapter
```

---

## Sources

- [Better Auth Documentation](https://better-auth.com/docs/basic-usage)
