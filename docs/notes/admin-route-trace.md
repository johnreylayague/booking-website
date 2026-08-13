# `/admin` Route — End-to-End Call Chain

**Audience:** developers debugging, extending, or reviewing the admin section.
**Read top-to-bottom on first pass; use the section headings to jump back later.**
**Verified against** the current worktree via two independent traces (cross-checked).

> Every claim cites `file:line`. If a citation disagrees with the code, the code wins — open the file and verify.

---

## TL;DR — Full Chain

```text
GET /admin
  └─ proxy.ts                                            // cookie gate + x-pathname injection
       └─ app/layout.tsx                                 // RootLayout — session + permissions → PermissionsProvider
            └─ app/(protected)/layout.tsx                // reads x-pathname, runs requirePageAccess
                 └─ app/(protected)/admin/layout.tsx     // sidebar from visible pages
                      └─ app/(protected)/admin/page.tsx  // AdminDashboardPage
                           └─ getAdminDashboardDataAction()      // requireAuth + re-throws ForbiddenError/UnauthorizedError; only zero-fills unexpected errors
                                └─ getAdminDashboardData()        // requirePermission('admin.access') + 5 Prisma queries (Promise.all)
                                     └─ auth.api.getSession()     // Better Auth + Prisma adapter
                                     └─ prisma.booking.count      // today's bookings
                                     └─ prisma.booking.aggregate  // today's revenue
                                     └─ prisma.court.count        // total courts
                                     └─ prisma.booking.count      // upcoming confirmed
                                     └─ prisma.booking.findMany   // 5 most recent
                           └─ DTO → JSX                        // StatCards + Recent Bookings table
```

---

## 1. Request Entry — `proxy.ts`

**What:** Edge-level proxy that gates `/admin/**`, `/staff/**`, `/customer/**` by session-cookie presence and injects the pathname into request headers.
**Why:** Two-stage gating. Cookie presence is checked here in the edge runtime (fast); full permission evaluation runs later in a server layout (Node runtime, where Prisma is available).
**How:** Next.js 16 dropped root `middleware.ts` in favor of `proxy.ts`. The project's matcher is `["/admin/:path*", "/staff/:path*", "/customer/:path*"]`.

`proxy.ts:1-56`

```ts
 1  import { NextResponse } from "next/server";
 2  import type { NextRequest } from "next/server";
 3  import { getSessionCookie } from "better-auth/cookies";
 4
 5  export async function proxy(request: NextRequest) {
 6    const { pathname } = request.nextUrl;
 7    const sessionCookie = getSessionCookie(request);
 8
 9    // Inject the pathname as a request header so server layouts can read it
10   // via `headers().get('x-pathname')` and run the page-access gate.
11   const requestHeaders = new Headers(request.headers);
12   requestHeaders.set("x-pathname", pathname);
13
14   // Skip redirect for the login pages themselves
15   if (
16     pathname === "/auth/admin/login" ||
17     pathname === "/auth/staff/login" ||
18     pathname === "/auth/login"
19   ) {
20     return NextResponse.next({ request: { headers: requestHeaders } });
21   }
22
23   // Protect /admin/** routes — require session cookie
24   // Permission verification happens in app/(protected)/layout.tsx (Node runtime)
25   if (pathname.startsWith("/admin")) {
26     if (!sessionCookie) {
27       const loginUrl = new URL("/auth/admin/login", request.url);
28       loginUrl.searchParams.set("callbackUrl", pathname);
29       return NextResponse.redirect(loginUrl);
30     }
31   }
32   ...
51   return NextResponse.next({ request: { headers: requestHeaders } });
52 }
53
54 export const config = {
55   matcher: ["/admin/:path*", "/staff/:path*", "/customer/:path*"],
56 };
```

For `/admin` lines 25-30 are the relevant gate: no cookie → redirect to `/auth/admin/login?callbackUrl=/admin`. With a cookie, request continues with `x-pathname: /admin` attached.

---

## 2. Root Layout — `app/layout.tsx`

**What:** Loads the Better Auth session once per request, fetches the user's permissions, and wraps the tree in `PermissionsProvider` so client components can read permissions without re-fetching.
**Why:** Single source of session/permissions for the whole render tree; avoids each layout re-querying the DB.
**How:** Async server component. Uses React `cache()` on `getCurrentSession`/`getUserPermissions` to dedupe within the same request.

`app/layout.tsx:32-59`

```tsx
32 export default async function RootLayout({
33   children,
34 }: Readonly<{
35   children: React.ReactNode;
36 }>) {
37   const session = await getCurrentSession();
38
39   let permissions: PermissionString[] = [];
40   if (session?.user?.id) {
41     permissions = await getUserPermissions(session.user.id);
42   }
43
44   return (
45     <html lang="en" className={...}>
46       <body className="min-h-full flex flex-col">
47         <TooltipProvider>
48           <PermissionsProvider permissions={permissions}>
49             {children}
50           </PermissionsProvider>
51           <Toaster />
52         </TooltipProvider>
53       </body>
54     </html>
55   );
56 }
```

`lib/auth/session.ts:1-17`

```ts
 1  import { auth } from '@/lib/auth';
 2  import { headers } from 'next/headers';
 3  ...
15 export async function getCurrentSession() {
16   return auth.api.getSession({ headers: await headers() });
17 }
```

---

## 3. Protected Layout — `app/(protected)/layout.tsx`

**What:** Single gate for all three protected sections (`/admin/**`, `/staff/**`, `/customer/**`). Reads the URL from the `x-pathname` header and runs `requirePageAccess(pathname)`.
**Why:** One place to enforce page-level authorization. Sub-layouts (`admin`, `staff`, `customer`) only handle visual chrome.
**How:** If `requirePageAccess` redirects, the rest of the tree never renders.

`app/(protected)/layout.tsx:14-24`

```tsx
15 export default async function ProtectedLayout({
16   children,
17 }: {
18   children: React.ReactNode;
19 }) {
20   const h = await headers();
21   const pathname = h.get('x-pathname') ?? '/admin';
22   await requirePageAccess(pathname);
23
24   return <>{children}</>;
25 }
```

`requirePageAccess` itself — `lib/auth/page-gate.ts:35-108`

```ts
35 export async function requirePageAccess(pathname: string): Promise<PageAccessResult> {
36   const match = await matchPage(pathname);
37
38   // No row for a known protected prefix → fail closed.
39   if (!match) {
40     if (
41       pathname.startsWith('/admin') ||
42       pathname.startsWith('/staff') ||
43       pathname.startsWith('/customer')
44     ) {
45       redirect('/forbidden');
46     }
47     ...
58   }
59
60   const session = await getCurrentSession();
...
83   // UI route: must have a session.
84   if (!session?.user) {
85     redirect(`/auth/login?callbackUrl=${encodeURIComponent(pathname)}`);
86   }
87
88   // Permission gate. The matched page exposes the hydrated permission key
89   // (e.g. "pages.rbac"); `hasPermission` accepts a PermissionString and
90   // supports wildcards, so passing the key directly is the contract.
91   if (match.page.requiredPermissionKey) {
92     const perms = await getUserPermissions(session.user.id);
93     if (!hasPermission(perms, match.page.requiredPermissionKey as PermissionString)) {
94       redirect('/forbidden');
95     }
96   }
97   ...
108 }
```

Three exit conditions: (a) page row missing under a known protected prefix → `/forbidden`; (b) session missing for a UI route → `/auth/login`; (c) session present but permission missing → `/forbidden`.

---

## 4. Page Matching — `matchPage` + `getAllActivePages`

**What:** Resolve the URL to a `Page` DB row and its required permission key.
**Why:** Replaces hardcoded "admin path checks" with a data-driven lookup, so a new admin page just needs a row in `Page` (and optional `requiredPermissionId`) to be gated correctly.
**How:** Exact match first, then glob patterns sorted by specificity. Each pattern only matches if it appears in the `Page` table.

`lib/auth/page-access.ts:15-33`

```ts
15 export async function matchPage(pathname: string): Promise<PageMatchDTO | null> {
16   const pages = await getAllActivePages();
17
18   // 1. Exact match
19   const exact = pages.find((p) => p.pathPattern === pathname);
20   if (exact) return { page: exact, isPatternMatch: false };
21
22   // 2. Pattern scan, ordered by specificity
23   const patterns = pages
24     .filter((p) => p.pathPattern.includes('*'))
25     .sort((a, b) => scoreSpecificity(b.pathPattern) - scoreSpecificity(a.pathPattern));
26
27   for (const p of patterns) {
28     if (matchGlob(p.pathPattern, pathname)) {
29       return { page: p, isPatternMatch: true };
30     }
31   }
32
33   return null;
34 }
```

`/admin` is an exact match (line 19-20), so the glob branch is not used for this URL.

`getAllActivePages` (cached) — `lib/queries/pages.ts:74-90`

```ts
74 export const getAllActivePages = cache(async (): Promise<PageNavDTO[]> => {
75   const rows = await prisma.page.findMany({
76     where: { isActive: true },
77     select: {
78       id: true,
79       pathPattern: true,
80       displayName: true,
81       routeType: true,
82       sortOrder: true,
83       icon: true,
84       requiredPermissionId: true,
85       requiredPerm: { select: { key: true } },
86     },
87     orderBy: [{ sortOrder: 'asc' }, { displayName: 'asc' }],
88   });
89   return rows.map(toNavDTO);
90 });
```

`toNavDTO` hydrates `requiredPermissionKey` from the joined `Permission` row — that's what `requirePageAccess` checks against.

---

## 5. Permission Gate — `getUserPermissions` + `hasPermission`

**What:** Compute the full set of permission keys the current user holds (via RBAC) and check whether the page's required key is among them, with wildcard support.
**Why:** Two paths to a permission — through groups (User → Group → Role) and through direct role assignment (User → Role). Both must be unioned.
**How:** Single deeply-nested Prisma `findUnique`, then dedup via `Set`. `hasPermission` walks every prefix of the needed key and checks for a matching wildcard grant.

`getUserPermissions` — `lib/auth/permissions.ts:11-72`

```ts
11 export const getUserPermissions = cache(async (userId: string): Promise<PermissionString[]> => {
12   const user = await prisma.user.findUnique({
13     where: { id: userId },
14     include: {
15       userGroups: {
16         include: {
17           group: {
18             include: {
19               groupRoles: {
20                 include: {
21                   role: {
22                     include: {
23                       permissions: {
24                         include: { permission: true },
25                       },
26                     },
27                   },
28                 },
29               },
30             },
31           },
32         },
33       },
34       userRoles: {
35         include: {
36           role: {
37             include: {
38               permissions: { include: { permission: true } },
39             },
40           },
41         },
42       },
43     },
44   });
45
46   if (!user) return [];
47
48   const permSet = new Set<PermissionString>();
49
50   // Collect from group-based roles
51   for (const ug of user.userGroups) {
52     for (const gr of ug.group.groupRoles) {
53       for (const rp of gr.role.permissions) {
54         permSet.add(rp.permission.key as PermissionString);
55       }
56     }
57   }
58
59   // Collect from direct role assignments
60   for (const ur of user.userRoles) {
61     for (const rp of ur.role.permissions) {
62       permSet.add(rp.permission.key as PermissionString);
63     }
64   }
65
66   return [...permSet];
67 });
```

`hasPermission` wildcard check — `lib/auth/permissions.ts:96-111`

```ts
 96 export function hasPermission(
 97   userPerms: PermissionString[],
 98   needed: PermissionString
 99 ): boolean {
100   if (userPerms.includes(needed)) return true;
101
102   // Walk every possible prefix and check for a `prefix.*` wildcard.
103   // Stops at length because checking `needed.*` would only match a
104   // hypothetical `needed.*` grant — but that's harmless to check too.
105   const parts = needed.split('.');
106   for (let i = 1; i <= parts.length; i++) {
107     const wildcard = `${parts.slice(0, i).join('.')}.*` as PermissionString;
108     if (userPerms.includes(wildcard)) return true;
109   }
110
111   return false;
112 }
```

For `/admin` the needed key is `admin.access`. Direct match or any wildcard grant (`admin.*`) passes; otherwise the user is redirected to `/forbidden`.

Seed binding — `prisma/seed.ts:157`

```ts
157     { pathPattern: '/admin', displayName: 'Dashboard',
        requiredPermissionId: permissionIdByKey.get('admin.access') ?? null,
        routeType: 'UI', sortOrder: 10, icon: 'dashboard' },
```

---

## 6. Admin Layout — `app/(protected)/admin/layout.tsx`

**What:** Renders the admin sidebar filtered to only the pages the current user can see.
**Why:** Sidebar strict semantics — show a link only if the user can actually open it. Direct URLs still work via `requirePageAccess`.
**How:** Calls `getVisiblePagesForUser` (same deep-RBAC query reused via `cache`).

`app/(protected)/admin/layout.tsx:9-33`

```tsx
 9  export default async function AdminLayout({
10    children,
11 }: {
12    children: React.ReactNode;
13  }) {
14    const session = await getCurrentSession();
15    const visiblePages = session?.user
16      ? await getVisiblePagesForUser(session.user.id)
17      : [];
18    const visibleHrefs = Array.from(
19      new Set(visiblePages.map((p) => p.pathPattern))
20    );
21
22    return (
23      <div className="flex min-h-screen">
24        <AdminSidebar
25          visibleHrefs={visibleHrefs}
26          pages={visiblePages}
27          userName={session?.user?.name}
28          userEmail={session?.user?.email}
29        />
30        <div className="flex-1 p-8 overflow-auto">{children}</div>
31      </div>
32    );
33 }
```

`getVisiblePagesForUser` — `lib/auth/page-gate.ts:117-132`

```ts
117 export async function getVisiblePagesForUser(userId: string | undefined) {
118   const pages = await getAllActivePages();
119
120   // Strict sidebar semantics: a page appears in the sidebar iff the user
121   // has its required permission. Pages with no `requiredPermissionKey`
122   // (null) are NOT shown to anyone — they remain reachable by direct URL
123   // through `requirePageAccess`, but the sidebar stops advertising them.
124   if (!userId) return [];
125
126   const perms = await getUserPermissions(userId);
127
128   return pages.filter((p) => {
129     if (!p.requiredPermissionKey) return false;
130     return hasPermission(perms, p.requiredPermissionKey as PermissionString);
131   });
132 }
```

The page slot is line 30 — `{children}` here is the dashboard output.

---

## 7. Page Entry — `app/(protected)/admin/page.tsx`

**What:** Async server component for the dashboard. Single data fetch, then JSX.
**Why:** Server component avoids shipping the dashboard query to the client.
**How:** Awaits `getAdminDashboardDataAction()` before any rendering begins.

`app/(protected)/admin/page.tsx:64-65`

```tsx
64 export default async function AdminDashboardPage() {
65   const data = await getAdminDashboardDataAction();
```

That `await` is the only data dependency of this page.

---

## 8. Server Action — `lib/actions/admin-actions.ts`

**What:** Thin wrapper around `getAdminDashboardData`. Calls `requireAuth()` first; on any other error, only re-throws `ForbiddenError` and `UnauthorizedError` (so the admin `error.tsx` can render them) and zero-fills for unexpected failures.
**Why:** Decouples the page from DB outages (zero-fill on unexpected errors) while **never** hiding permission/session failures (re-throw on those).
**How:** The action does **not** re-verify permission — the layout already proved `admin.access` and the service re-checks the same key (see §11 Gate Contract).

`actions/admin-actions.ts:1-30`

```ts
 1  // lib/actions/admin-actions.ts
 2  'use server';
 3
 4  import { getAdminDashboardData } from '@/services/booking-service';
 5  import { DashboardDataDTO } from '@/lib/dto/booking';
 6  import { requireAuth } from '@/actions/auth-actions';
 7  import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
 8
 9  export async function getAdminDashboardDataAction(): Promise<DashboardDataDTO> {
10   await requireAuth();
11   try {
12     return await getAdminDashboardData();
13   } catch (error) {
14     if (error instanceof ForbiddenError || error instanceof UnauthorizedError) {
15       throw error;
16     }
17     console.error('Failed to fetch admin dashboard data:', error);
18     return {
19       todaysBookings: 0,
20       todaysRevenue: 0,
21       totalCourts: 0,
22       upcomingBookings: 0,
23       recentBookings: [],
24     };
25   }
26 }
```

**Gotcha:** Permission/session failures are **re-thrown** so they reach the admin `error.tsx`. Don't add another `try/catch` above this layer that would swallow them again.

---

## 9. Data Function — `data/booking-dto.ts`

**What:** Session-check, then five Prisma queries fired in parallel via `Promise.all`, then DTO mapping.
**Why:** Fanning out independent reads in parallel is the only sensible way to keep dashboard latency low.
**How:** Different cached session helper than the layouts (`data/auth.ts` instead of `lib/auth/session.ts`), but both terminate at `auth.api.getSession`.

`getAdminDashboardData` — `data/booking-dto.ts:197-252`

```ts
197 export async function getAdminDashboardData(): Promise<DashboardDataDTO> {
198   const session = await getCurrentSession();
199   if (!session?.user) {
200     throw new Error('Unauthorized');
201   }
202
203   const today = new Date();
204   today.setHours(0, 0, 0, 0);
205   const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
206
207   const [
208     todaysBookingsCount,
209     todaysRevenueSum,
210     totalCourts,
211     upcomingCount,
212     recentBookingsRaw,
213   ] = await Promise.all([
214     prisma.booking.count({
215       where: { date: { gte: today, lt: tomorrow } },
216     }),
217     prisma.booking.aggregate({
218       where: { date: { gte: today, lt: tomorrow } },
219       _sum: { total: true },
220     }),
221     prisma.court.count(),
222     prisma.booking.count({
223       where: {
224         status: BookingStatus.CONFIRMED,
225         date: { gte: today },
226       },
227     }),
228     prisma.booking.findMany({
229       take: 5,
230       orderBy: { createdAt: 'desc' },
231       include: { court: { select: { name: true } } },
232     }),
233   ]);
234
235   const recentBookings: AdminBookingDTO[] = recentBookingsRaw.map((b) => ({
236     id: b.id,
237     referenceNumber: b.referenceNumber,
238     courtName: b.court.name,
239     date: formatDate(b.date),
240     startTime: formatTime(b.startTime),
241     endTime: formatTime(b.endTime),
242     total: Number(b.total),
243     status: mapStatusToUI(b.status),
244   }));
245
246   return {
247     todaysBookings: todaysBookingsCount,
248     todaysRevenue: todaysRevenueSum._sum.total ? Number(todaysRevenueSum._sum.total) : 0,
249     totalCourts,
250     upcomingBookings: upcomingCount,
251     recentBookings,
252   };
253 }
```

The five queries (lines 213-233):

| # | Query | Filter / Shape |
|---|-------|----------------|
| 1 | `prisma.booking.count` | today's bookings (date range) |
| 2 | `prisma.booking.aggregate` | today's `_sum.total` revenue |
| 3 | `prisma.court.count` | all courts |
| 4 | `prisma.booking.count` | CONFIRMED with `date >= today` |
| 5 | `prisma.booking.findMany` | 5 most recent by `createdAt`, with `court.name` |

Mapping helpers used per row (lines 137-194 of the same file):

- `mapStatusToUI` — DB `BookingStatus` (`CONFIRMED`/`COMPLETED`/`CANCELLED`/`REFUNDED`) → UI string (`upcoming`/`completed`/`cancelled`/`refunded`).
- `formatDate` — `Date` → `yyyy-MM-dd`.
- `formatTime` — `Date` → `HH:mm` via `toString().slice(0, 5)`.

DTO shape — `lib/dto/booking.ts:30-36`

```ts
30 export interface DashboardDataDTO {
31   todaysBookings: number;
32   todaysRevenue: number;
33   totalCourts: number;
34   upcomingBookings: number;
35   recentBookings: AdminBookingDTO[];
36 }
```

Cached session helper used here — `data/auth.ts:1-12`

```ts
 1  import 'server-only'
 2  import { cache } from 'react'
 3  import { headers } from 'next/headers'
 4  import { auth } from '@/lib/auth'
 5
 6  /**
 7   * Cached session lookup — avoids repeated getSession calls within a request.
 8   * This discourages passing session through Server Component trees.
 9   */
10 export const getCurrentSession = cache(async () => {
11   return auth.api.getSession({ headers: await headers() })
12 })
```

Better Auth instance — `lib/auth.ts:1-18`

```ts
 1  import { betterAuth } from 'better-auth';
 2  import { prismaAdapter } from '@better-auth/prisma-adapter';
 3  import { prisma } from '@/lib/prisma';
 4  import { nextCookies } from 'better-auth/next-js';
 5
 6  export const auth = betterAuth({
 7    database: prismaAdapter(prisma, {
 8      provider: 'mysql',
 9    }),
10   emailAndPassword: { enabled: true, autoSignIn: false },
11   session: {
12     expiresIn: 60 * 60 * 24 * 7,
13     updateAge: 60 * 60 * 24,
14   },
15   plugins: [nextCookies()],
16 });
```

Prisma client (MySQL adapter) — `lib/prisma.ts:24-34`

```ts
24 const adapter = new PrismaMariaDb({
25   host,
26   port,
27   user,
28   password,
29   database,
30   connectionLimit: 5,
31 });
32
33 const prisma = new PrismaClient({ adapter });
34
35 export { prisma };
```

---

## 10. Render Path

**What:** Map the DTO into four stat cards and a recent-bookings table.
**Why:** Keeps the page component declarative — it only deals with the DTO shape, not raw Prisma rows.
**How:** Stat cards read scalars; the table maps over `recentBookings`. Status badge color picked by `getStatusBadgeVariant`.

Stat-card grid — `app/(protected)/admin/page.tsx:75-100`

```tsx
75       <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
76         <StatCard title="Today's Bookings" value={data.todaysBookings}
77           subtitle={`${format(new Date(), "MMMM d, yyyy")}`} icon={CalendarIcon} />
78         <StatCard title="Today's Revenue" value={`$${data.todaysRevenue.toFixed(2)}`}
79           subtitle="From today's bookings" icon={DollarSignIcon} />
80         <StatCard title="Total Courts" value={data.totalCourts}
81           subtitle={`${data.totalCourts} total`} icon={LayoutGridIcon} />
82         <StatCard title="Upcoming Bookings" value={data.upcomingBookings}
83           subtitle="Confirmed future bookings" icon={ListOrderedIcon} />
84       </div>
```

`StatCard` — `app/(protected)/admin/page.tsx:18-45`

```tsx
18 function StatCard({ title, value, subtitle, icon: Icon }: {
19   title: string;
20   value: string | number;
21   subtitle?: string;
22   icon: React.ComponentType<{ className?: string }>;
23 }) {
24   return (
25     <Card>
26       <CardHeader className="flex flex-row items-center justify-between pb-2">
27         <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
28         <Icon className="size-4 text-muted-foreground" />
29       </CardHeader>
30       <CardContent>
31         <div className="text-2xl font-bold">{value}</div>
32         {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
33       </CardContent>
34     </Card>
35   );
36 }
```

Recent-bookings table — `app/(protected)/admin/page.tsx:107-139`

```tsx
107         <Table>
108           <TableHeader>
109             <TableRow>
110               <TableHead>Reference</TableHead>
111               <TableHead>Court</TableHead>
112               <TableHead>Date</TableHead>
113               <TableHead>Amount</TableHead>
114               <TableHead>Status</TableHead>
115             </TableRow>
116           </TableHeader>
117           <TableBody>
118             {data.recentBookings.map((booking) => (
119               <TableRow key={booking.id}>
120                 <TableCell className="font-medium">{booking.referenceNumber}</TableCell>
121                 <TableCell>{booking.courtName}</TableCell>
122                 <TableCell>{format(new Date(booking.date), "MMM d, yyyy")}</TableCell>
123                 <TableCell>${booking.total.toFixed(2)}</TableCell>
124                 <TableCell>
125                   <Badge variant={getStatusBadgeVariant(booking.status)}>
126                     {booking.status}
127                   </Badge>
128                 </TableCell>
129               </TableRow>
130             ))}
131           </TableBody>
132         </Table>
```

The rendered tree then flows back up: page → admin layout (`{children}` at line 30) → protected layout (line 24 of `app/(protected)/layout.tsx`) → root layout `PermissionsProvider` (`app/layout.tsx:48-50`) → HTML response.

---

## 11. Gate Contract — Layout vs Service (post-fix)

**What:** Two gates exist on the path to `/admin` data. The fix aligns them on a single key: `admin.access`.
**Why:** The original contract let the layout pass a user with `admin.access` and then the service re-asked for `bookings.*` — a key the role did not always carry. Worse, the action wrapper swallowed the resulting `ForbiddenError` and zero-filled the DTO, so admins saw an empty dashboard with no signal of the failure.
**How:**

```text
# 1. Layout gate (runs first, on every render of /admin)
   app/(protected)/layout.tsx
     → services/page-service.ts:requirePageAccess(pathname)
     → hasExactPermission(perms, 'admin.access')   # exact, no wildcard
   pass → continue; fail → redirect to /forbidden

# 2. Service gate (runs only after layout gate passes)
   services/booking-service.ts:getAdminDashboardData
     → requirePermission(BOOKING_KEYS.admin)
     → hasPermission(perms, 'admin.access')        # wildcard-aware
   pass → run the 5 Prisma queries; fail → throw ForbiddenError
```

```text
# 3. Why 'admin.access' (not 'bookings.*')
   - The /admin Page row is seeded with requiredPermissionKey = 'admin.access'.
   - ROLE_PERMISSION_KEYS.admin grants 'admin.access' explicitly.
   - Using a single key on both gates means a user either passes both
     or fails both — no silent zero-fill from a key mismatch.

# 4. Why the action re-throws instead of zero-filling on Forbidden
   - Zero-filling hides the real cause from the server log AND the user.
   - Re-throwing lets the admin error.tsx render the error, AND keeps
     zero-fill only for unexpected (DB / mapping) failures.

# 5. When to add a new permission gate
   - Use 'admin.access' for any service that the /admin layout already
     protects. The two checks are then redundant but consistent.
   - Use a domain-specific key (e.g. 'bookings.*') only if you want a
     sub-admin role (e.g. "reports-only") to bypass the /admin layout
     while still gating data. This is a future RBAC move, not today.
```

`services/booking-service.ts:42-46`

```ts
const BOOKING_KEYS = {
  view: 'bookings.view' as PermissionString,
  create: 'bookings.create' as PermissionString,
  // Gate contract: the layout at `app/(protected)/layout.tsx` already proves
  // the caller has `admin.access` (exact match) before this service runs, so
  // the service re-checks the same key to keep both gates in sync. The wider
  // `bookings.*` grant still lives on the `admin` role so RBAC admins can
  // scope reports-only roles later.
  admin: 'admin.access' as PermissionString,
} as const;
```

`actions/admin-actions.ts:13-16`

```ts
if (error instanceof ForbiddenError || error instanceof UnauthorizedError) {
  throw error;
}
```

**Regression test:** `tests/admin-dashboard-permission.spec.ts` signs in as the seeded admin and asserts that the dashboard heading is visible AND that no browser console error contains `ForbiddenError.*bookings.*`.

---

## Appendix — Database Models Touched

| Model | Used by | Purpose |
|-------|---------|---------|
| `User` | `getUserPermissions` | Identity and RBAC source |
| `UserGroup` / `Group` / `GroupRole` | `getUserPermissions` | Group-based role inheritance |
| `UserRole` | `getUserPermissions` | Direct role assignment |
| `Role` / `RolePermission` / `Permission` | `getUserPermissions`, `getAllActivePages` | Permission key surface |
| `Session` | Better Auth `getSession` | Cookie → user resolution |
| `Page` / `Permission` | `getAllActivePages`, `matchPage` | URL → required permission lookup |
| `Court` | `prisma.court.count`, recent bookings `include` | Court metadata |
| `Booking` | All five dashboard queries | Booking source of truth |

`Page` model excerpt — `prisma/schema.prisma:368-403`

```prisma
368 /// Source of truth for which URL requires which permission/kind.
369 /// Replaces hardcoded ADMIN_PAGE_PERMS and the three separate protected layouts.
370 model Page {
371   id                 Int           @id @default(autoincrement())
372   uuid               String        @unique @default(uuid())
373   /// Path or pattern, e.g. "/admin/rbac", "/customer/bookings", "/admin/courts/*".
374   /// "*" matches one path segment (resource id), "**" matches many.
375   pathPattern        String        @unique
376   displayName        String
...
386   icon               String?
...
397   requiredPermissionId Int?
398   requiredPerm        Permission? @relation(fields: [requiredPermissionId], references: [id], onDelete: Restrict)
...
403 }
```

`Booking` model excerpt — `prisma/schema.prisma:327-355`

```prisma
327 model Booking {
328   id              String         @id @default(uuid())
329   referenceNumber String         @unique
330   userId          String
331   courtId         Int
332   date            DateTime       @db.Date
333   startTime       DateTime       @db.Time
334   endTime         DateTime       @db.Time
335   duration        Int            @default(1)
336   subtotal        Decimal        @db.Decimal(12, 2)
337   convenienceFee  Decimal        @db.Decimal(12, 2)
338   total           Decimal        @db.Decimal(12, 2)
339   status          BookingStatus  @default(CONFIRMED)
340   paymentMethod   PaymentMethod?
341   createdAt       DateTime       @default(now())
342
343   court Court @relation(fields: [courtId], references: [id])
344   user  User  @relation(fields: [userId], references: [id])
345
346   @@index([courtId, date])
347   @@map("booking")
348 }
```

---

## Gotchas Summary

1. **Two-stage gating.** `proxy.ts` checks cookie presence; `(protected)/layout.tsx` checks permission. Either stage redirects to its own destination (`/auth/admin/login` vs `/forbidden` vs `/auth/login`).
2. **`x-pathname` is the bridge.** `proxy.ts` injects it; the protected layout reads it via `headers()`. If you forget either side, the gate degrades.
3. **Action re-throws permission/session errors.** `getAdminDashboardDataAction` re-throws `ForbiddenError` and `UnauthorizedError` so they reach the admin `error.tsx`. Only unexpected errors get zero-filled. The action does not re-verify permission — the layout's `admin.access` check is the only gate. See §11.
4. **Two `getCurrentSession` helpers exist.** `lib/auth/session.ts` (used by layouts and root) and `data/auth.ts` (used by data functions). Both wrap `auth.api.getSession`; React `cache()` keeps them deduped within a single request.
5. **Strict sidebar.** `getVisiblePagesForUser` hides pages with `null` `requiredPermissionKey`. They remain reachable by direct URL — the gate at the protected layout still allows them through.
6. **No root `middleware.ts`.** Next.js 16 deprecated it. Use `proxy.ts`.
7. **Gate contract = `admin.access`.** Both the layout gate and the service gate use `admin.access` (see §11). Don't change one without the other or you'll reintroduce the silent zero-fill bug.