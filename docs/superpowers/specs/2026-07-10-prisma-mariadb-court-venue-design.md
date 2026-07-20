# Prisma + MariaDB Court Venue Setup — Phase 1

## Overview

Set up Prisma ORM with MariaDB for the court booking website. Phase 1 covers the core venue and court structure: `Venue`, `Court`, `SportType`, `OperatingHours`, and `BlockedSlot`.

Credentials: MariaDB at `localhost:3308`, user `court / Default123`, database `court_booking`.

---

## Data Models

### Entity Relationship

```
Venue ──1:N──► Court ──N:1──► SportType
Court ──1:N──► OperatingHours
Court ──1:N──► BlockedSlot
```

### SportType
| Field       | Type     | Constraints          |
|-------------|----------|----------------------|
| id          | String   | PK, UUID, default    |
| name        | String   | Unique, Not Null     |
| description | String?  | Nullable             |

### Venue
| Field       | Type     | Constraints          |
|-------------|----------|----------------------|
| id          | String   | PK, UUID, default    |
| name        | String   | Not Null             |
| address     | String   | Not Null             |
| location    | String   | Not Null             |
| coordinates | Json?    | Nullable             |
| createdAt   | DateTime | Not Null, default    |
| updatedAt   | DateTime | Not Null, auto       |

### Court
| Field        | Type     | Constraints             |
|--------------|----------|-------------------------|
| id           | String   | PK, UUID, default       |
| venueId      | String   | FK → Venue.id          |
| name         | String   | Not Null                |
| sportTypeId  | String   | FK → SportType.id      |
| description  | String?  | Nullable                |
| images       | Json     | Default: []            |
| pricePerHour | Decimal  | DECIMAL(12,2)          |
| amenities    | Json     | Default: []            |
| rules        | Json     | Default: []            |
| rating       | Decimal  | DECIMAL(3,2), default 0|
| reviewCount  | Int      | Default: 0             |
| location     | String   | Not Null                |
| coordinates  | Json?    | Nullable                |
| createdAt    | DateTime | Not Null, default       |
| updatedAt    | DateTime | Not Null, auto          |

### OperatingHours
| Field      | Type     | Constraints                  |
|------------|----------|-------------------------------|
| id         | String   | PK, UUID, default             |
| courtId    | String   | FK → Court.id                 |
| dayOfWeek  | Int      | Not Null (0=Sunday, 6=Saturday)|
| openTime   | String   | Not Null (HH:MM)              |
| closeTime  | String   | Not Null (HH:MM)              |
| closed     | Boolean  | Default: false                |

Unique constraint: `(courtId, dayOfWeek)`

### BlockedSlot
| Field     | Type     | Constraints          |
|-----------|----------|----------------------|
| id        | String   | PK, UUID, default    |
| courtId   | String   | FK → Court.id       |
| date      | Date     | Not Null (YYYY-MM-DD)|
| time      | String   | Not Null (HH:MM)    |
| reason    | String?  | Nullable             |
| createdAt | DateTime | Not Null, default     |

---

## Prisma Schema

Location: `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client"
  output   = "../prisma/generated/prisma/client"
}

datasource db {
  provider = "mysql"
}

model SportType {
  id          String  @id @default(uuid())
  name        String  @unique
  description String?

  courts Court[]

  @@index([name])
}

model Venue {
  id          String   @id @default(uuid())
  name        String
  address     String
  location    String
  coordinates Json?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  courts Court[]

  @@index([location])
}

model Court {
  id           String    @id @default(uuid())
  venueId      String
  name         String
  sportTypeId  String
  description  String?
  images       Json      @default([])
  pricePerHour Decimal   @db.Decimal(12, 2)
  amenities    Json      @default([])
  rules        Json      @default([])
  rating       Decimal   @default(0) @db.Decimal(3, 2)
  reviewCount  Int       @default(0)
  location     String
  coordinates  Json?
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt

  venue          Venue           @relation(fields: [venueId], references: [id], onDelete: Cascade)
  sportType      SportType       @relation(fields: [sportTypeId], references: [id])
  operatingHours OperatingHours[]
  blockedSlots   BlockedSlot[]

  @@index([venueId])
  @@index([sportTypeId])
  @@index([location])
  @@index([pricePerHour])
}

model OperatingHours {
  id        String  @id @default(uuid())
  courtId   String
  dayOfWeek Int
  openTime  String
  closeTime String
  closed    Boolean @default(false)

  court Court @relation(fields: [courtId], references: [id], onDelete: Cascade)

  @@unique([courtId, dayOfWeek])
  @@index([courtId])
}

model BlockedSlot {
  id        String   @id @default(uuid())
  courtId   String
  date      Date     @db.Date
  time      String
  reason    String?
  createdAt DateTime @default(now())

  court Court @relation(fields: [courtId], references: [id], onDelete: Cascade)

  @@index([courtId])
  @@index([courtId, date])
}
```

---

## Prisma Config

Location: `prisma.config.ts`

```typescript
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
  },
});
```

> `prisma.config.ts` uses `DATABASE_URL` for the migration CLI. The runtime adapter uses the individual env vars below.

---

## Environment Variables

File: `.env` — **all required, no fallbacks**

```
DB_HOST=localhost
DB_PORT=3308
DB_USER=court
DB_PASSWORD=Default123
DB_NAME=court_booking
```

> `prisma.config.ts` also needs `DATABASE_URL` for the migration CLI. Add it to `.env` so migrations work: `DATABASE_URL="mysql://court:Default123@localhost:3308/court_booking"`.

---

## Prisma Client Singleton

Location: `lib/prisma.ts`

```typescript
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../prisma/generated/prisma/client";

const host = process.env.DB_HOST;
const port = process.env.DB_PORT;
const user = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME;

if (!host || !port || !user || !password || !database) {
  throw new Error("Missing required environment variables: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME");
}

const adapter = new PrismaMariaDb({
  host,
  port: Number(port),
  user,
  password,
  database,
  connectionLimit: 5,
});

const prisma = new PrismaClient({ adapter });

export default prisma;
```

All env vars are **required** — no fallbacks. The app throws at startup if any are missing.

---

## Implementation Steps

1. Install packages: `npm install prisma --save-dev`, `npm install @prisma/client`, `npm install @prisma/adapter-mariadb`
2. Run `npx prisma init` to scaffold `prisma/schema.prisma`, `prisma.config.ts`, `.env`
3. Replace scaffolded `prisma/schema.prisma` with the schema above
4. Replace scaffolded `prisma.config.ts` with the config above
5. Update `.env` with the individual env vars (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME) — all required
6. Create `lib/prisma.ts` with the singleton above (validates env vars at startup)
7. Run `npx prisma generate` to generate the client
8. Run `npx prisma migrate dev --name init` to create the database and tables

---

## Phase 2 (Future)

Booking, User, Review, PaymentMethod, Role, BookingStatus, PaymentMethodType — these are out of scope for Phase 1.
