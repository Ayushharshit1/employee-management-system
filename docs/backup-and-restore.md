# MySQL Backup & Staging Restore Guide

This guide covers automated **encrypted off-site MySQL backups** for Hobby/Docker deployments alongside Railway Pro snapshot options.

## 1. Least-Privilege Backup User (MySQL)

Create a dedicated read-only backup user rather than using `root` or the application read/write account:

```sql
CREATE USER 'ems_backup'@'%' IDENTIFIED BY '<STRONG_RANDOM_PASSWORD>';
GRANT SELECT, LOCK TABLES, SHOW VIEW, EVENT, TRIGGER ON railway.* TO 'ems_backup'@'%';
FLUSH PRIVILEGES;
```

*(Replace `railway` with `ems_db` for local Docker Compose.)*

## 2. GitHub Actions Encrypted Backup Setup (`.github/workflows/backup-mysql.yml`)

Add the following **Repository Secrets** in GitHub Settings → Secrets and variables → Actions:

- `BACKUP_MYSQL_HOST`: MySQL public TCP proxy host (when enabled) or self-managed DB host
- `BACKUP_MYSQL_PORT`: MySQL port (default `3306` or Railway TCP proxy port)
- `BACKUP_MYSQL_DATABASE`: Target schema (`railway` on Railway)
- `BACKUP_MYSQL_USER`: `ems_backup`
- `BACKUP_MYSQL_PASSWORD`: Dedicated password for `ems_backup`
- `BACKUP_ENCRYPTION_KEY`: High-entropy passphrase (min 24 chars) used for AES-256-CBC (`PBKDF2`, 100k iterations)

The workflow runs daily at `03:00 UTC` (and manually via `workflow_dispatch`), dumps consistent InnoDB snapshots (`--single-transaction --no-tablespaces`), encrypts with OpenSSL AES-256, records a SHA-256 checksum, and stores encrypted artifacts off-site for 14 days.

## 3. Safe Staging Restore Verification (`scripts/restore-mysql.sh`)

Never test backups by restoring directly over production (`ems_db` / `railway`). `scripts/restore-mysql.sh` verifies `.sha256`, decrypts with `BACKUP_ENCRYPTION_KEY`, and restores into an isolated staging schema:

```bash
BACKUP_FILE=./backups/ems_backup_ems_db_20261208T000000Z.sql.gz.enc \
BACKUP_ENCRYPTION_KEY='<KEY>' \
TARGET_MYSQL_HOST=127.0.0.1 \
TARGET_MYSQL_PORT=3307 \
TARGET_MYSQL_DATABASE=ems_restore_staging \
TARGET_MYSQL_USER=root \
MYSQL_PWD='<STAGING_ROOT_OR_ADMIN_PASSWORD>' \
./scripts/restore-mysql.sh
```

Then validate row counts in `ems_restore_staging` (`flyway_schema_history`, `users`, `roles`, `departments`, `employees`, `leave_requests`, `audit_logs`) before dropping `ems_restore_staging`.

## 4. Railway Pro Upgrade Alternative

If you upgrade the Railway workspace to **Pro**, enable Railway's native `DAILY`, `WEEKLY`, and `MONTHLY` volume snapshot schedules and Point-in-Time Recovery (PITR) directly on the managed `MySQL` service.
