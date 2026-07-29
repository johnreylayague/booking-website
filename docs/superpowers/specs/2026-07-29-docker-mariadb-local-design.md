# Design: Local MariaDB via Docker Compose

## Context

The Next.js app currently connects to an external MariaDB instance. The goal is to self-host MariaDB locally using Docker, replacing the external dependency.

## Requirements

- **MariaDB version**: 10.6.24
- **Host port**: 3310 (container port 3306)
- **Persistence**: Data survives container restarts via named volume
- **Healthcheck**: Container reports healthy status
- **Credentials**: Read from `.env` via Docker Compose variable substitution
- **User/database**: Handled by Prisma (no pre-creation needed)
- **Location**: `docker-compose.yaml` at project root (alongside `.env`)

## Design

### File: `docker-compose.yaml`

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

### Why at project root

Docker Compose auto-reads `.env` in the same directory as the compose file. Placing `docker-compose.yaml` at project root (alongside `.env`) means no `--env-file` flag needed.

### Notes

- `mariadb_data` is a named Docker volume — survives container restarts/stops
- `healthcheck.sh` is bundled in the official `mariadb` image
- Prisma will create the `court` user, `court_booking` database, and all tables via migrations

## Update Required

`.env` file must change `DB_PORT=3308` → `DB_PORT=3310` to point to the Docker container.

## Out of Scope

- Init scripts (Prisma handles schema)
- Non-root user pre-creation
- php/nginx services
- Backup strategy