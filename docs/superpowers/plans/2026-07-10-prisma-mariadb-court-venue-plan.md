# Prisma + MariaDB Court Venue Setup — Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Set up Prisma ORM with MariaDB adapter for the court booking website — 5 models (SportType, Venue, Court, OperatingHours, BlockedSlot) with migrations.

**Architecture:** Prisma v7 with MariaDB adapter. Schema lives in `prisma/schema.prisma`, runtime client singleton at `lib/prisma.ts`. The `prisma.config.ts` handles the migration CLI datasource via `DATABASE_URL`; the singleton uses individual env vars.

**Tech Stack:** `prisma`, `@prisma/client`, `@prisma/adapter-mariadb`, MariaDB at `localhost:3308`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `prisma/schema.prisma` | Create/replace | All 5 models: SportType, Venue, Court, OperatingHours, BlockedSlot |
| `prisma.config.ts` | Create/replace | Prisma v7 datasource config for migrations |
| `lib/prisma.ts` | Create | Runtime PrismaClient singleton with MariaDB adapter |
| `.env` | Modify | Add DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DATABASE_URL |

---

## Task 1: Install Prisma packages

**Files:**
- Modify: `package.json` (deps)

- [ ] **Step 1: Install Prisma CLI, Client, and MariaDB adapter**

```bash
npm install prisma --save-dev
npm install @prisma/client
npm install @prisma/adapter-mariadb
```

Expected: All three packages installed without errors.

- [ ] **Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "deps: add prisma, @prisma/client, @prisma/adapter-mariadb"
```

---

## Task 2: Scaffold Prisma

**Files:**
- Create: `prisma/schema.prisma` (scaffolded by CLI)
- Create: `prisma.config.ts` (scaffolded by CLI)
- Modify: `.env` (scaffolded by CLI)

- [ ] **Step 1: Run prisma init**

```bash
npx prisma init
```

Expected output:
```
✔ Your Prisma schema was created at prisma/schema.prisma
✔ Created prisma.config.ts
✔ Created .env
```

- [ ] **Step 2: Commit the scaffold**

```bash
git add prisma/ .env
git commit -m "chore: scaffold prisma init"
```

---

## Task 3: Configure Prisma schema

**Files:**
- Modify: `prisma/schema.prisma` (replace entire file)

- [ ] **Step 1: Write the complete schema**

Replace the scaffolded `prisma/schema.prisma` content with:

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

- [ ] **Step 2: Commit**

```bash
git add prisma/schema.prisma
git commit -m "feat: add SportType, Venue, Court, OperatingHours, BlockedSlot models"
```

---

## Task 4: Configure prisma.config.ts

**Files:**
- Modify: `prisma.config.ts` (replace entire file)

- [ ] **Step 1: Write prisma.config.ts**

Replace the scaffolded `prisma.config.ts` content with:

```typescript
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add prisma.config.ts
git commit -m "chore: configure prisma.config.ts datasource"
```

---

## Task 5: Configure environment variables

**Files:**
- Modify: `.env`

- [ ] **Step 1: Update .env with all required variables**

Add these to `.env` (the `DATABASE_URL` line from init should already exist — update if needed):

```
DB_HOST=localhost
DB_PORT=3308
DB_USER=court
DB_PASSWORD=Default123
DB_NAME=court_booking
DATABASE_URL="mysql://court:Default123@localhost:3308/court_booking"
```

> All 5 individual vars are **required** — no fallbacks. `DATABASE_URL` is also required for the migration CLI.

- [ ] **Step 2: Commit**

```bash
git add .env
git commit -m "chore: add MariaDB env vars for court_booking database"
```

---

## Task 6: Create Prisma client singleton

**Files:**
- Create: `lib/prisma.ts`

- [ ] **Step 1: Write lib/prisma.ts**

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

- [ ] **Step 2: Commit**

```bash
git add lib/prisma.ts
git commit -m "feat: add Prisma client singleton with MariaDB adapter"
```

---

## Task 7: Generate Prisma client

**Files:**
- Create: `prisma/generated/prisma/client/` (generated output — do not commit)

- [ ] **Step 1: Run prisma generate**

```bash
npx prisma generate
```

Expected output:
```
✔ Generated Prisma Client in 1.23s
```

- [ ] **Step 2: Verify generated client exists**

```bash
ls prisma/generated/prisma/client/
```

Expected: `index.d.ts`, `index.js`, and other generated files present.

- [ ] **Step 3: Commit generated output**

```bash
git add prisma/generated/
git commit -m "chore: add generated Prisma client"
```

---

## Task 8: Run initial migration

**Files:**
- Create: `prisma/migrations/` (migration SQL history)

- [ ] **Step 1: Create and apply initial migration**

```bash
npx prisma migrate dev --name init
```

Expected: Prisma creates the `court_booking` database and applies migrations for all 5 tables.

> If the database `court_booking` does not exist yet, Prisma will error. Create it first:
> ```bash
> mysql -u court -p -e "CREATE DATABASE court_booking;"
> ```

- [ ] **Step 2: Verify migration applied**

```bash
npx prisma migrate status
```

Expected: `Database schema is in sync with the migrations directory.`

- [ ] **Step 3: Commit migrations**

```bash
git add prisma/migrations/
git commit -m "chore: add initial migration for court, venue, sport_type, operating_hours, blocked_slots tables"
```

---

## Verification

After all tasks complete, confirm:
1. `npx prisma generate` succeeds with no errors
2. `npx prisma migrate status` shows schema in sync
3. `lib/prisma.ts` exports a singleton that connects to MariaDB
4. All 5 models exist in the database (`npx prisma studio` to inspect visually)
