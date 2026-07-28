# Admin Bookings — Mock to Database Migration

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace mock data in `/admin/bookings` with real database data using server actions, following the DAL & DTO pattern.

**Architecture:** Server Component fetches bookings via a thin server action that calls a DAL function with Prisma JOINs. A Client Component handles search filtering and dialog interactions.

**Tech Stack:** Next.js Server Components, Prisma, TypeScript, date-fns

---

## File Structure

| File | Action | Purpose |
|------|--------|---------|
| `lib/dto/booking.ts` | Modify | Add `AdminBookingDetailDTO` type |
| `data/booking-dto.ts` | Modify | Add `getAdminBookingsDTO()` DAL function |
| `lib/actions/admin-bookings-actions.ts` | Create | Server action wrapper |
| `app/(protected)/admin/bookings/page.tsx` | Modify | Convert to Server Component |
| `app/(protected)/admin/bookings/bookings-table.tsx` | Create | Client component for interactivity |

---

## Task 1: Add `AdminBookingDetailDTO` Type

**Files:**
- Modify: `lib/dto/booking.ts`

- [ ] **Step 1: Add `AdminBookingDetailDTO` interface to `lib/dto/booking.ts`**

```typescript
export interface AdminBookingDetailDTO {
  id: string;
  referenceNumber: string;
  userName: string;
  userPhone: string | null;
  courtName: string;
  courtVenue: string;
  date: string;        // yyyy-MM-dd
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: BookingStatusDTO;
  createdAt: string;   // ISO string for formatting in UI
}
```

---

## Task 2: Add DAL Function `getAdminBookingsDTO()`

**Files:**
- Modify: `data/booking-dto.ts`

- [ ] **Step 1: Add `mapBookingToDetailDTO()` helper function to `data/booking-dto.ts`**

Add this helper after the existing `mapStatusToUI()` function (around line 138):

```typescript
function mapBookingToDetailDTO(booking: {
  id: string;
  referenceNumber: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  subtotal: Decimal;
  convenienceFee: Decimal;
  total: Decimal;
  status: BookingStatus;
  createdAt: Date;
  court: { name: string; location: string };
  user: { profile: { fullName: string; phoneNumber: string | null } | null };
}): AdminBookingDetailDTO {
  return {
    id: booking.id,
    referenceNumber: booking.referenceNumber,
    userName: booking.user.profile?.fullName ?? 'Unknown',
    userPhone: booking.user.profile?.phoneNumber ?? null,
    courtName: booking.court.name,
    courtVenue: booking.court.location,
    date: formatDate(booking.date),
    startTime: formatTime(booking.startTime),
    endTime: formatTime(booking.endTime),
    subtotal: Number(booking.subtotal),
    convenienceFee: Number(booking.convenienceFee),
    total: Number(booking.total),
    status: mapStatusToUI(booking.status),
    createdAt: booking.createdAt.toISOString(),
  };
}
```

- [ ] **Step 2: Add `getAdminBookingsDTO()` function to `data/booking-dto.ts`**

Add after `getAdminDashboardData()` (at end of file):

```typescript
export async function getAdminBookingsDTO(): Promise<AdminBookingDetailDTO[]> {
  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      court: { select: { name: true, location: true } },
      user: { include: { profile: { select: { fullName: true, phoneNumber: true } } } },
    },
  });

  return bookings.map(mapBookingToDetailDTO);
}
```

---

## Task 3: Create Server Action

**Files:**
- Create: `lib/actions/admin-bookings-actions.ts`

- [ ] **Step 1: Create `lib/actions/admin-bookings-actions.ts`**

```typescript
// lib/actions/admin-bookings-actions.ts
'use server';

import { getAdminBookingsDTO } from '@/data/booking-dto';
import type { AdminBookingDetailDTO } from '@/lib/dto/booking';

export async function getAdminBookingsAction(): Promise<AdminBookingDetailDTO[]> {
  try {
    return await getAdminBookingsDTO();
  } catch (error) {
    console.error('Failed to fetch admin bookings:', error);
    return [];
  }
}
```

---

## Task 4: Create Client Table Component

**Files:**
- Create: `app/(protected)/admin/bookings/bookings-table.tsx`

- [ ] **Step 1: Create `bookings-table.tsx` Client Component**

```tsx
"use client";

import { useState } from "react";
import { format } from "date-fns";
import { CopyIcon, CheckIcon, EyeIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AdminBookingDetailDTO, BookingStatusDTO } from "@/lib/dto/booking";

function getStatusBadgeVariant(
  status: BookingStatusDTO
) {
  switch (status) {
    case "upcoming":
      return "default";
    case "pending":
      return "secondary";
    case "completed":
      return "outline";
    case "cancelled":
    case "refunded":
      return "destructive";
    default:
      return "secondary";
  }
}

function BookingDetailsDialog({ booking }: { booking: AdminBookingDetailDTO }) {
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Booking Details - {booking.referenceNumber}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Reference</p>
            <p className="font-medium">{booking.referenceNumber}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <Badge variant={getStatusBadgeVariant(booking.status)}>
              {booking.status}
            </Badge>
          </div>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Court</p>
          <p className="font-medium">{booking.courtName}</p>
          <p className="text-sm text-muted-foreground">{booking.courtVenue}</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Date</p>
            <p className="font-medium">{format(new Date(booking.date), "MMMM d, yyyy")}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Time</p>
            <p className="font-medium">
              {booking.startTime} - {booking.endTime}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Player Name</p>
            <p className="font-medium">{booking.userName}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Phone</p>
            <p className="font-medium">{booking.userPhone || "N/A"}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Subtotal</p>
            <p className="font-medium">${booking.subtotal.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Convenience Fee</p>
            <p className="font-medium">${booking.convenienceFee.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="font-bold">${booking.total.toFixed(2)}</p>
          </div>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Booked On</p>
          <p className="font-medium">
            {format(new Date(booking.createdAt), "MMMM d, yyyy 'at' h:mm a")}
          </p>
        </div>
      </div>
    </DialogContent>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Tooltip>
      <TooltipTrigger>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleCopy}
          className="text-muted-foreground"
        >
          {copied ? (
            <CheckIcon className="size-3" />
          ) : (
            <CopyIcon className="size-3" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {copied ? "Copied!" : "Copy"}
      </TooltipContent>
    </Tooltip>
  );
}

export function BookingsTable({ bookings }: { bookings: AdminBookingDetailDTO[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingDetailDTO | null>(null);

  const filteredBookings = bookings.filter((booking) => {
    const query = searchQuery.toLowerCase();
    return (
      booking.referenceNumber.toLowerCase().includes(query) ||
      booking.userName.toLowerCase().includes(query) ||
      (booking.userPhone && booking.userPhone.includes(query))
    );
  });

  return (
    <>
      <div className="flex items-center gap-4">
        <Input
          placeholder="Search by reference, name, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Reference</TableHead>
            <TableHead>Player Name</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Court</TableHead>
            <TableHead>Date/Time</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredBookings.map((booking) => (
            <TableRow key={booking.id}>
              <TableCell className="font-medium">{booking.referenceNumber}</TableCell>
              <TableCell>{booking.userName}</TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <span>{booking.userPhone || "N/A"}</span>
                  {booking.userPhone && <CopyButton value={booking.userPhone} />}
                </div>
              </TableCell>
              <TableCell>{booking.courtName}</TableCell>
              <TableCell>
                <div>
                  <div>{format(new Date(booking.date), "MMM d, yyyy")}</div>
                  <div className="text-xs text-muted-foreground">
                    {booking.startTime} - {booking.endTime}
                  </div>
                </div>
              </TableCell>
              <TableCell>${booking.total.toFixed(2)}</TableCell>
              <TableCell>
                <Badge variant={getStatusBadgeVariant(booking.status)}>
                  {booking.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <Dialog>
                  <DialogTrigger>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setSelectedBooking(booking)}
                    >
                      <EyeIcon className="size-4" />
                    </Button>
                  </DialogTrigger>
                  {selectedBooking?.id === booking.id && (
                    <BookingDetailsDialog booking={selectedBooking} />
                  )}
                </Dialog>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {filteredBookings.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No bookings found matching your search.
        </div>
      )}
    </>
  );
}
```

---

## Task 5: Convert Page to Server Component

**Files:**
- Modify: `app/(protected)/admin/bookings/page.tsx`

- [ ] **Step 1: Replace entire `page.tsx` content**

```tsx
import { getAdminBookingsAction } from "@/lib/actions/admin-bookings-actions";
import { BookingsTable } from "./bookings-table";

export default async function AdminBookingsPage() {
  const bookings = await getAdminBookingsAction();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Bookings</h1>
        <p className="text-muted-foreground">
          View and manage all court bookings
        </p>
      </div>

      <BookingsTable bookings={bookings} />
    </div>
  );
}
```

---

## Task 6: Verify Implementation

- [ ] **Step 1: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 2: Start dev server and verify page loads**

```bash
npm run dev
```

Navigate to `http://localhost:3000/admin/bookings`

Expected: Table populated with real booking data from database

- [ ] **Step 3: Test search functionality**

Type in search box — should filter results client-side instantly

- [ ] **Step 4: Test booking details dialog**

Click eye icon — should show booking details with correct data

---

## Spec Coverage Check

| Spec Requirement | Task |
|------------------|------|
| Add `AdminBookingDetailDTO` type | Task 1 |
| Add `getAdminBookingsDTO()` DAL | Task 2 |
| Create server action wrapper | Task 3 |
| Convert page to Server Component | Task 5 |
| Extract client interactivity | Task 4 |
| Status mapping | Task 2 (in `mapBookingToDetailDTO`) |
| Date/time formatting | Task 2 (uses existing `formatDate`/`formatTime`) |
| Error handling (empty array on failure) | Task 3 |
