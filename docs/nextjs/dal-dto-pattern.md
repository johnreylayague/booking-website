# Next.js DAL & DTO Pattern

> **Source:** This document is based on [Next.js Data Security Guide](https://nextjs.org/docs/app/guides/data-security) and [Server Actions Guide](https://nextjs.org/docs/app/guides/server-actions).

---

## Data Fetching Approaches

Next.js recommends three approaches depending on project type:

| Approach | Use Case |
|----------|----------|
| [External HTTP APIs](#external-http-apis) | Existing large applications with separate backend teams |
| [Data Access Layer](#data-access-layer) | **Recommended for new projects** |
| [Component-Level Data Access](#component-level-data-access) | Prototypes and learning |

> "We recommend choosing one data fetching approach and avoiding mixing them. This makes it clear for both developers working in your code base and security auditors what to expect."
> — [Next.js Data Security Guide](https://nextjs.org/docs/app/guides/data-security)

---

## Data Access Layer (DAL)

> "For new projects, we recommend creating a dedicated **Data Access Layer (DAL)**. This is an internal library that controls how and when data is fetched, and what gets passed to your render context."
> — [Next.js Data Security Guide](https://nextjs.org/docs/app/guides/data-security)

### DAL Requirements

A Data Access Layer should:

- Only run on the server
- Perform authorization checks
- Return safe, minimal **Data Transfer Objects (DTOs)**

### Location

```
data/
  auth.ts           # Auth helpers
  user-dto.ts       # DTOs
```

### Auth Helper with `cache`

From [data-security.md](https://nextjs.org/docs/app/guides/data-security):

```ts filename="data/auth.ts"
import { cache } from 'react'
import { cookies } from 'next/headers'

// Cached helper methods makes it easy to get the same value in many places
// without manually passing it around. This discourages passing it from Server
// Component to Server Component which minimizes risk of passing it to a Client
// Component.
export const getCurrentUser = cache(async () => {
  const cookieStore = await cookies()
  const token = cookieStore.get('AUTH_TOKEN')
  const decodedToken = await decryptAndValidate(token)
  // Don't include secret tokens or private information as public fields.
  // Use classes to avoid accidentally passing the whole object to the client.
  return new User(decodedToken.id)
})
```

---

## Data Transfer Object (DTO)

> "Return only the data relevant for this query and not everything." — [APIMinimization](https://www.w3.org/2001/tag/doc/APIMinimization)

### DTO Example

From [data-security.md](https://nextjs.org/docs/app/guides/data-security):

```tsx filename="data/user-dto.tsx"
import 'server-only'
import { getCurrentUser } from './auth'

function canSeeUsername(viewer: User) {
  // Public info for now, but can change
  return true
}

function canSeePhoneNumber(viewer: User, team: string) {
  // Privacy rules
  return viewer.isAdmin || team === viewer.team
}

export async function getProfileDTO(slug: string) {
  // Don't pass values, read back cached values, also solves context and easier to make it lazy

  // use a database API that supports safe templating of queries
  const [rows] = await sql`SELECT * FROM user WHERE slug = ${slug}`
  const userData = rows[0]

  const currentUser = await getCurrentUser()

  // only return the data relevant for this query and not everything
  // <https://www.w3.org/2001/tag/doc/APIMinimization>
  return {
    username: canSeeUsername(currentUser) ? userData.username : null,
    phonenumber: canSeePhoneNumber(currentUser, userData.team)
      ? userData.phonenumber
      : null,
  }
}
```

### Using a DTO in a Page

```tsx filename="app/page.tsx"
import { getProfileDTO } from '../../data/user-dto'

export default async function Page({ params }) {
  const { slug } = await params
  // This page can now safely pass around this profile knowing
  // that it shouldn't contain anything sensitive.
  const profile = await getProfileDTO(slug)
  // ...
}
```

---

## Server Action Delegation

> "Just as we recommend a Data Access Layer for reading data, you can apply the same pattern to mutations. This keeps authentication, authorization, and database logic in a dedicated `server-only` module, while `"use server"` actions stay thin."
> — [Next.js Data Security Guide](https://nextjs.org/docs/app/guides/data-security)

### DAL with Auth and Authorization

From [data-security.md](https://nextjs.org/docs/app/guides/data-security):

```ts filename="data/posts.ts"
import 'server-only'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

export async function deletePost(postId: string) {
  const session = await auth()
  if (!session?.user) {
    throw new Error('Unauthorized')
  }

  const post = await db.post.findUnique({ where: { id: postId } })

  if (post.authorId !== session.user.id) {
    throw new Error('Forbidden')
  }

  await db.post.delete({ where: { id: postId } })
}
```

### Thin Server Action

```ts filename="app/actions.ts"
'use server'

import { deletePost } from '@/data/posts'
import { revalidatePath } from 'next/cache'

export async function deletePostAction(postId: string) {
  await deletePost(postId) // Auth + authz happen inside the DAL
  revalidatePath('/posts')
}
```

---

## Controlling Return Values

> "Server Action return values are serialized and sent to the client. Shape them to what the UI renders, not raw database records."
> — [Next.js Server Actions Guide](https://nextjs.org/docs/app/guides/server-actions)

### Return Only What the UI Needs

From [data-security.md](https://nextjs.org/docs/app/guides/data-security):

```tsx filename="app/actions.ts"
// BAD: Returns the full database record, which may include
// internal fields the client should not see.
export async function updateUser(data: FormData) {
  const session = await auth()
  if (!session?.user) {
    throw new Error('Unauthorized')
  }
  return db.user.update({
    where: { id: session.user.id },
    data: { name: data.get('name') as string },
  })
}

// GOOD: Returns only what the client needs.
export async function updateUserSafe(data: FormData) {
  const session = await auth()
  if (!session?.user) {
    throw new Error('Unauthorized')
  }
  await db.user.update({
    where: { id: session.user.id },
    data: { name: data.get('name') as string },
  })
  return { success: true }
}
```

---

## Component-Level Data Access (Avoid)

> "For quick prototypes and iteration, database queries can be placed directly in Server Components. This approach, however, makes it easier to accidentally expose private data to the client."
> — [Next.js Data Security Guide](https://nextjs.org/docs/app/guides/data-security)

### Bad Example

```tsx filename="app/page.tsx"
// EXPOSED: This exposes all the fields in userData to the client because
// we are passing the data from the Server Component to the Client.
return <Profile user={userData} />
```

### Good Example: Sanitize First

```ts filename="data/user.ts"
import { sql } from './db'

export async function getUser(slug: string) {
  const [rows] = await sql`SELECT * FROM user WHERE slug = ${slug}`
  const user = rows[0]

  // Return only the public fields
  return {
    name: user.name,
  }
}
```

```tsx filename="app/page.tsx"
import { getUser } from '../data/user'
import Profile from './ui/profile'

export default async function Page({ params }) {
  const { slug } = await params
  const publicProfile = await getUser(slug)
  return <Profile user={publicProfile} />
}
```

---

## Security Checklist

| Concern | Mitigation |
|---------|------------|
| Server code in client bundle | Use `import 'server-only'` |
| Raw DB records exposed | Return DTOs with only necessary fields |
| Unvalidated client input | Zod validation in Server Action |
| Missing auth checks | DAL performs auth on every access |
| IDOR vulnerabilities | Check ownership in DAL |
| Excessive data exposure | DTOs filter fields per permission level |

---

## Related Docs

- [Data Security Guide](https://nextjs.org/docs/app/guides/data-security)
- [Server Actions Guide](https://nextjs.org/docs/app/guides/server-actions)
- [Forms Guide](https://nextjs.org/docs/app/guides/forms)
- [Authentication Guide](https://nextjs.org/docs/app/guides/authentication)
- [React Server Components](https://react.dev/reference/rsc/server-components)
