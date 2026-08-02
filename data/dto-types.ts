/**
 * Internal DTO data layer types.
 *
 * These are the Prisma-row-shape types that mappers in `data/dto-helpers.ts`
 * take as input. They are NOT the user-facing DTOs (those live in `lib/dto/`).
 * `Prisma` prefix makes their origin clear.
 */

import type { Decimal } from '@prisma/client/runtime/client';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

// Prisma row shape returned by `prisma.booking.findMany({ include: { court, user: { include: { profile } } } })`.
export type PrismaBookingWithCourtAndUser = {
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
};

// Prisma row shape returned by `prisma.page.findMany()` (full Page row).
export type PrismaPageRow = {
  id: number;
  pathPattern: string;
  displayName: string;
  description: string | null;
  routeType: string;
  parentId: number | null;
  sortOrder: number;
  isActive: boolean;
  icon: string | null;
  createdAt: Date;
  updatedAt: Date;
  requiredPermissionId: number | null;
  requiredPerm: { key: string } | null;
};

// Prisma row shape returned by `prisma.page.findMany()` (slim select for sidebar).
export type PrismaPageNavRow = {
  id: number;
  pathPattern: string;
  displayName: string;
  routeType: string;
  sortOrder: number;
  icon: string | null;
  requiredPermissionId: number | null;
  requiredPerm: { key: string } | null;
};
