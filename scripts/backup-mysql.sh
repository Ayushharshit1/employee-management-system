#!/usr/bin/env bash
set -euo pipefail
umask 077

# Encrypted MySQL backup script for Hobby/Docker/self-managed EMS deployments.
# Reads credentials strictly from environment variables and never prints secrets.

: "${MYSQL_HOST:?MYSQL_HOST is required}"
: "${MYSQL_PORT:=3306}"
: "${MYSQL_DATABASE:?MYSQL_DATABASE is required}"
: "${MYSQL_USER:?MYSQL_USER is required}"
: "${MYSQL_PWD:?MYSQL_PWD is required}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is required (min 24 chars recommended)}"

BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
SAFE_DB="${MYSQL_DATABASE//[^a-zA-Z0-9_-]/_}"
OUT_FILE="${BACKUP_DIR}/ems_backup_${SAFE_DB}_${TIMESTAMP}.sql.gz.enc"
CHECKSUM_FILE="${OUT_FILE}.sha256"

if [[ ${#BACKUP_ENCRYPTION_KEY} -lt 16 ]]; then
  echo "ERROR: BACKUP_ENCRYPTION_KEY must be at least 16 characters." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"

echo "Starting encrypted MySQL backup for database '${MYSQL_DATABASE}' at ${TIMESTAMP}..."

export MYSQL_PWD
export BACKUP_ENCRYPTION_KEY

mysqldump \
  --host="${MYSQL_HOST}" \
  --port="${MYSQL_PORT}" \
  --user="${MYSQL_USER}" \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --events \
  --no-tablespaces \
  --set-gtid-purged=OFF \
  "${MYSQL_DATABASE}" \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -pass env:BACKUP_ENCRYPTION_KEY -out "${OUT_FILE}"

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${OUT_FILE}" > "${CHECKSUM_FILE}"
else
  shasum -a 256 "${OUT_FILE}" > "${CHECKSUM_FILE}"
fi

# Prune backups older than retention policy
find "${BACKUP_DIR}" -maxdepth 1 -type f -name "ems_backup_${SAFE_DB}_*.sql.gz.enc*" -mtime +"${BACKUP_RETENTION_DAYS}" -delete

echo "Encrypted backup completed: ${OUT_FILE} ($(wc -c < "${OUT_FILE}" | tr -d ' ') bytes)"
