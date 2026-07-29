# Docker MariaDB Local Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a local MariaDB 10.6.24 instance via Docker Compose for development.

**Architecture:** Single-service Docker Compose with a persistent named volume. MariaDB runs on host port 3310. Compose file at project root auto-reads `.env`.

**Tech Stack:** Docker Compose, MariaDB 10.6.24

---

### Task 1: Create docker-compose.yaml

**Files:**
- Create: `docker-compose.yaml`

- [ ] **Step 1: Write the docker-compose.yaml**

```yaml
name: booking_website

services:
  mariadb:
    image: mariadb:10.6.24
    environment:
      MARIADB_ROOT_PASSWORD: ${DB_PASSWORD}
    ports:
      - "${DB_PORT}:3306"
    volumes:
      - mariadb_data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "healthcheck.sh", "--connect", "--innodb_initialized"]

volumes:
  mariadb_data:
```

---

### Task 2: Update .env DB_PORT

**Files:**
- Modify: `.env:3`

- [ ] **Step 1: Change DB_PORT from 3308 to 3310**

Run: `grep -n "DB_PORT" .env`
Expected: `DB_PORT=3308`

- [ ] **Step 2: Commit**

```bash
git add docker-compose.yaml
git commit -m "feat: add local MariaDB via Docker Compose"
```

---

### Task 3: Verify Docker Compose starts

- [ ] **Step 1: Start MariaDB container**

Run: `docker compose -f docker-compose.yaml up -d`
Expected: Container starts and is healthy

- [ ] **Step 2: Verify container is running**

Run: `docker compose -f docker-compose.yaml ps`
Expected: mariadb service shows healthy status

---

**Spec coverage:** docker-compose.yaml creation ✅, port 3310 ✅, volume persistence ✅, healthcheck ✅, .env update ✅, root placement ✅

**No placeholders found.**