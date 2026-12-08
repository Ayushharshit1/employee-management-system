#!/usr/bin/env bash
set -euo pipefail
umask 077

# Decrypts and restores an encrypted EMS MySQL backup into a target staging database.
# Refuses restoring into 'ems_db' or 'railway' unless ALLOW_PRODUCTION_TARGET=true is explicitly set.

: "${BACKUP_FILE:?BACKUP_FILE path (.sql.gz.enc) is required}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is required}"
: "${TARGET_MYSQL_HOST:?TARGET_MYSQL_HOST is required}"
: "${TARGET_MYSQL_PORT:=3306}"
: "${TARGET_MYSQL_DATABASE:?TARGET_MYSQL_DATABASE is required}"
: "${TARGET_MYSQL_USER:?TARGET_MYSQL_USER is required}"
: "${MYSQL_PWD:?MYSQL_PWD is required}"

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "ERROR: Backup file not found: ${BACKUP_FILE}" >&2
  exit 1
fi

if [[ "${ALLOW_PRODUCTION_TARGET:-false}" != "true" ]] && [[ "${TARGET_MYSQL_DATABASE}" == "ems_db" || "${TARGET_MYSQL_DATABASE}" == "railway" ]]; then
  echo "ERROR: Refusing restore into '${TARGET_MYSQL_DATABASE}' without ALLOW_PRODUCTION_TARGET=true. Use a staging database name." >&2
  exit 1
fi

CHECKSUM_FILE="${BACKUP_FILE}.sha256"
if [[ -f "${CHECKSUM_FILE}" ]]; then
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "${CHECKSUM_FILE}"
  else
    shasum -a 256 -c "${CHECKSUM_FILE}"
  fi
fi

export MYSQL_PWD
export BACKUP_ENCRYPTION_KEY

echo "Restoring '${BACKUP_FILE}' into staging database '${TARGET_MYSQL_DATABASE}' on ${TARGET_MYSQL_HOST}:${TARGET_MYSQL_PORT}..."

mysql \
  --host="${TARGET_MYSQL_HOST}" \
  --port="${TARGET_MYSQL_PORT}" \
  --user="${TARGET_MYSQL_USER}" \
  -e "CREATE DATABASE IF NOT EXISTS \`${TARGET_MYSQL_DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -pass env:BACKUP_ENCRYPTION_KEY -in "${BACKUP_FILE}" \
  | gunzip \
  | mysql \
      --host="${TARGET_MYSQL_HOST}" \
      --port="${TARGET_MYSQL_PORT}" \
      --user="${TARGET_MYSQL_USER}" \
      "${TARGET_MYSQL_DATABASE}"

echo "Restore completed into '${TARGET_MYSQL_DATABASE}'."
