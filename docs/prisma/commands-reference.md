# Prisma Commands Reference

## Quick Command Reference

| Command | When to Use |
|---------|-------------|
| `npx prisma init` | First time setting up Prisma in a project |
| `npx prisma generate` | Generate TypeScript client from schema |
| `npx prisma migrate dev --name <name>` | Create and apply migration (dev) |
| `npx prisma migrate deploy` | Deploy pending migrations (production) |
| `npx prisma migrate reset` | Wipe DB and re-run all migrations (dev only) |
| `npx prisma db push` | Sync schema to DB without migration (dev) |
| `npx prisma db pull` | Reverse engineer existing DB to schema |
| `npx prisma db execute` | Run raw SQL against database |
| `npx prisma db seed` | Populate database with sample data |
| `npx prisma migrate status` | Check migration state |
| `npx prisma validate` | Check schema for errors |
| `npx prisma format` | Format schema file |
| `npx prisma studio` | Open GUI to view/edit data |

---

## Scenario-Based Sequences

### A. Starting a New Project (First-Time Setup)

```bash
# 1. Initialize Prisma
npx prisma init

# 2. Edit schema.prisma with your models

# 3. Generate Prisma Client
npx prisma generate

# 4. Create and apply initial migration
npx prisma migrate dev --name init
```

### B. Adding a New Model or Field

```bash
# 1. Edit prisma/schema.prisma

# 2. Create and apply migration
npx prisma migrate dev --name add_new_model

# 3. Regenerate client (also done by migrate dev, but safe to run again)
npx prisma generate
```

### C. Quick Schema Sync (Development Only)

Use when you want to skip migration history and sync schema directly.

```bash
# 1. Edit prisma/schema.prisma

# 2. Push schema changes to database (no migration created)
npx prisma db push

# 3. Generate client
npx prisma generate
```

### D. Resetting Development Database

**Warning: This deletes all data in the database.**

```bash
# 1. Reset database and re-run all migrations
npx prisma migrate reset
# Type 'y' to confirm

# 2. Generate client
npx prisma generate
```

### E. After Pulling Changes from Git

```bash
# 1. Apply any new migrations from teammates
npx prisma migrate dev

# 2. Generate client
npx prisma generate
```

### F. Inspecting an Existing Database

```bash
# 1. Reverse engineer existing database to schema
npx prisma db pull

# 2. Review generated schema
```

### G. Creating a Migration Without Applying

```bash
# 1. Create migration files only (does not apply)
npx prisma migrate dev --name add_new_field --create-only

# 2. Review SQL in prisma/migrations/

# 3. Apply when ready
npx prisma migrate deploy
```

### H. Checking Migration Status

```bash
# View which migrations are applied/pending
npx prisma migrate status
```

---

## Environment Setup

Set `DATABASE_URL` before running commands:

```bash
# Using .env.development
DATABASE_URL="mysql://court:Default123@localhost:3308/court_booking" npx prisma migrate dev

# Or load from .env file
npx dotenv env run -- npx prisma migrate dev
```

---

## Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `P1001` | Database not found | Create database first |
| `P1003` | Database doesn't exist | Run `CREATE DATABASE` or use `db push` |
| `P1012` | Schema validation error | Run `npx prisma validate` |
| `Authentication failed` | Wrong credentials | Check DATABASE_URL |

---

## Prisma Config

```ts
// prisma.config.ts
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
```

- Schema: `prisma/schema.prisma`
- Config: `prisma.config.ts`
- Generated client: `generated/prisma/`
- Migrations: `prisma/migrations/`
- Seed: `prisma/seed.ts`

---

## Running the Seed

### Option 1: Using Prisma CLI (Recommended)

Seed is configured in `prisma.config.ts` under `migrations.seed`:

```ts
export default defineConfig({
  migrations: {
    seed: "npx tsx prisma/seed.ts",
  },
});
```

Then run:

```bash
npx prisma db seed
```

### Option 2: Running Directly with tsx

```bash
npx tsx prisma/seed.ts
```

---

## Seed Scenarios

### S1. Fresh Database - First Seed

```bash
# Ensure migrations are applied
npx prisma migrate dev

# Run seed
npx prisma db seed
```

### S2. Re-seed - Wipe and Re-populate

```bash
# Delete existing seed data and re-seed
npx tsx prisma/seed.ts

# Or if configured
npx prisma db seed
```

### S3. Reset Database - Full Reset

```bash
# WARNING: This deletes ALL data
npx prisma migrate reset
# Type 'y' to confirm

# After reset, migrations auto-apply, then seed
npx prisma db seed
```

### S4. Partial Seed - Seed Specific Data Only

Edit `prisma/seed.ts` to comment out unwanted deletions/inserts, then:

```bash
npx tsx prisma/seed.ts
```

### S5. Verify Seed Data

```bash
# Open Prisma Studio to view seeded data
npx prisma studio
```

Or query via MySQL:

```bash
mysql -h localhost -P 3308 -u court -p court_booking -e "SELECT * FROM sport_type;"
```

### S6. Seed with Custom Data

Edit `prisma/seed.ts` with your custom venues, courts, etc., then:

```bash
npx tsx prisma/seed.ts
```

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Full MySQL connection string (e.g., `mysql://user:pass@host:3306/db`) |

Set in `.env` before running migrations or seed.
