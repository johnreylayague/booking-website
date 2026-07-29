# Docker MariaDB Local Setup

## Start MariaDB

From project root:

```bash
docker compose -f docker-compose.yaml up -d
```

## Check Status

```bash
docker compose -f docker-compose.yaml ps
```

## View Logs

```bash
docker compose -f docker-compose.yaml logs -f mariadb
```

## Stop Container

```bash
docker compose -f docker-compose.yaml down
```

## Remove Container + Volume

```bash
docker compose -f docker-compose.yaml down -v
```

## Restart with Updated Config

```bash
docker compose -f docker-compose.yaml up -d
```

## Connect via MySQL CLI

```bash
mysql -h 127.0.0.1 -P 3310 -u root -p
```

## Notes

- `docker-compose.yaml` is at project root (not in `docker/` folder) so it auto-reads `.env`
- Container port is 3306 inside Docker, exposed as 3310 on host
- Data persists in Docker named volume `booking_website_mariadb_data`
- Prisma handles database/user/table creation via migrations