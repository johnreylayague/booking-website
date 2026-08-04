# Atomic Reference Sequence and Idempotent Booking Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

## Goal

Fix race condition in reference number generation using `SELECT ... FOR UPDATE`, and add idempotency to prevent duplicate bookings from double-clicks, retries, and network failures.

## Architecture

- `ReferenceSequence` table stores `year + lastSeq`
- `Booking.idempotencyKey` prevents duplicate booking requests
- `getNextReferenceNumber(tx)` receives Prisma transaction client
- `createBooking(input)` manages transaction and idempotency
- Database unique constraints are the final protection against duplicates

## Tech Stack

Next.js, TypeScript, Prisma, MySQL

---

# Global Constraints

- `getNextReferenceNumber(tx)` does NOT create its own transaction
- Booking creation and reference generation happen inside one `$transaction`
- Reference format:

```
CA-YYYY-NNNNNN
```

Example:

```
CA-2026-000001
```

- Client generates `crypto.randomUUID()` idempotency key
- Same idempotency key always returns the same booking
- Different booking attempts use different keys

---

# Task 1: Update Prisma Schema

## Modify

`prisma/schema.prisma`

---

## Add idempotencyKey

```prisma
model Booking {
  id              String         @id @default(uuid())
  referenceNumber String         @unique
  idempotencyKey  String?        @unique

  userId          String
  courtId         Int
  date            DateTime       @db.Date
  startTime       DateTime       @db.Time
  endTime         DateTime       @db.Time
  duration        Int            @default(1)

  subtotal        Decimal        @db.Decimal(12,2)
  convenienceFee  Decimal        @db.Decimal(12,2)
  total           Decimal        @db.Decimal(12,2)

  status          BookingStatus  @default(CONFIRMED)
  paymentMethod   PaymentMethod?
  createdAt       DateTime       @default(now())

  court Court @relation(fields:[courtId], references:[id])
  user User @relation(fields:[userId], references:[id])

  @@index([courtId,date])
  @@map("booking")
}
```

`idempotencyKey` is nullable because old bookings do not have it.

---

## Add sequence table

```prisma
model ReferenceSequence {
  year    Int    @id
  lastSeq BigInt @default(0)

  @@map("reference_sequence")
}
```

---

## Migration

Create:

```
prisma/migrations/20260804000000_add_reference_sequence_idempotency/
```

`migration.sql`

```sql
CREATE TABLE IF NOT EXISTS reference_sequence (
  year INT NOT NULL,
  lastSeq BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY(year)
);


ALTER TABLE booking
ADD COLUMN idempotencyKey VARCHAR(191) NULL;


CREATE UNIQUE INDEX booking_idempotencyKey_key
ON booking(idempotencyKey);
```

Run:

```bash
npx prisma generate
```

---

# Task 2: Reference Number Generator

Create:

```
data/reference-sequence-dto.ts
```

```ts
import "server-only";

import { Prisma } from "@prisma/client";


export async function getNextReferenceNumber(
  tx: Prisma.TransactionClient
): Promise<string> {

  const year = new Date().getFullYear();


  await tx.$executeRaw`
    INSERT INTO reference_sequence(year,lastSeq)
    VALUES(${year},0)
    ON DUPLICATE KEY UPDATE lastSeq = lastSeq
  `;


  const rows =
    await tx.$queryRaw<{lastSeq: bigint}[]>`
      SELECT lastSeq
      FROM reference_sequence
      WHERE year = ${year}
      FOR UPDATE
    `;


  const current = rows[0];

  if (!current) {
    throw new Error(
      "Reference sequence not found"
    );
  }


  const nextSeq =
    current.lastSeq + BigInt(1);


  await tx.$executeRaw`
    UPDATE reference_sequence
    SET lastSeq=${nextSeq}
    WHERE year=${year}
  `;


  return `CA-${year}-${nextSeq
    .toString()
    .padStart(6,"0")}`;
}
```

---

# Task 3: Idempotent Booking Creation

Modify:

```
services/booking-service.ts
```

Import:

```ts
import { Prisma } from "@prisma/client";
import { getNextReferenceNumber } from "@/data/reference-sequence-dto";
```

---

Implementation:

```ts
type CreateBookingInput = {
  userId:string;
  idempotencyKey:string;
  courtId:number;
  date:Date;
  startTime:Date;
  endTime:Date;
  subtotal:number;
  convenienceFee:number;
  total:number;
  paymentMethod:PaymentMethod;
};


export async function createBooking(
  input:CreateBookingInput
){

  try {

    return await prisma.$transaction(
      async(tx)=>{


        const existing =
          await tx.booking.findUnique({
            where:{
              idempotencyKey:
                input.idempotencyKey
            }
          });


        if(existing){
          return existing;
        }


        const referenceNumber =
          await getNextReferenceNumber(tx);


        return tx.booking.create({
          data:{
            userId: input.userId,
            idempotencyKey: input.idempotencyKey,
            courtId: input.courtId,
            date: input.date,
            startTime: input.startTime,
            endTime: input.endTime,
            subtotal: input.subtotal,
            convenienceFee: input.convenienceFee,
            total: input.total,
            paymentMethod: input.paymentMethod,
            referenceNumber
          }
        });

      }
    );


  } catch(error){

    if(
      error instanceof Prisma.PrismaClientKnownRequestError
      &&
      error.code === "P2002"
    ){

      const existing =
        await prisma.booking.findUnique({
          where:{
            idempotencyKey:
              input.idempotencyKey
          }
        });


      if(existing){
        return existing;
      }

    }


    throw error;
  }
}
```

---

# Task 4: Client Idempotency Key

Modify:

```
booking-panel-client.tsx
```

Create:

```tsx
const idempotencyKeyRef =
  useRef<string>(
    crypto.randomUUID()
  );
```

Use:

```tsx
await bookCourt({
  ...data,
  idempotencyKey:
    idempotencyKeyRef.current
});
```

Do NOT reset after success.

Reason:

```
Request sent
      |
Server creates booking
      |
Response lost
      |
Client retries
      |
Same UUID
      |
Return existing booking
```

Reset only when starting a completely new booking:

```tsx
function openBooking(){

  idempotencyKeyRef.current =
    crypto.randomUUID();

}
```

---

# Final Flow

```
User clicks Book
        |
        v
Generate UUID
        |
        v
Transaction starts
        |
        v
Check idempotencyKey
        |
        +---- exists
        |        |
        |        v
        |    return booking
        |
        v
Generate reference number
        |
        v
Create booking
        |
        v
Commit
```

Result:

- Double click ✅
- Retry after timeout ✅
- Multiple users booking simultaneously ✅
- Sequential reference numbers ✅
- No duplicate bookings ✅
