#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f "$ROOT_DIR/.env" ]; then
  echo "ERROR: Missing .env file. Run 'cp .env.example .env' and set DB_PASSWORD and JWT_SECRET."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source "$ROOT_DIR/.env"
set +a

for var in DB_HOST DB_PORT DB_NAME DB_USERNAME DB_PASSWORD JWT_SECRET; do
  if [ -z "${!var:-}" ]; then
    echo "ERROR: Required environment variable '$var' is empty in .env"
    exit 1
  fi
done

if [[ "$DB_PASSWORD" == change_me* ]] || [[ "$JWT_SECRET" == replace-this* ]]; then
  echo "ERROR: .env still contains placeholder DB_PASSWORD or JWT_SECRET."
  exit 1
fi

if ! lsof -i :"${DB_PORT}" >/dev/null 2>&1; then
  echo "ERROR: MySQL is not listening on ${DB_HOST}:${DB_PORT}. Start it with: brew services start mysql"
  exit 1
fi

echo "==> Verifying MySQL connectivity for ${DB_USERNAME}@${DB_HOST}:${DB_PORT}/${DB_NAME}..."
if ! MYSQL_PWD="$DB_PASSWORD" mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USERNAME" -e "SELECT 1;" "$DB_NAME" >/dev/null 2>&1; then
  echo "ERROR: Access denied or database unreachable for '${DB_USERNAME}'@'${DB_HOST}' on '${DB_NAME}'."
  echo "Run ./scripts/init-db.sh and enter your MySQL root password when prompted."
  exit 1
fi

echo "==> Starting Spring Boot backend on port ${SERVER_PORT:-8080} (profile: ${SPRING_PROFILES_ACTIVE:-dev})..."
exec mvn spring-boot:run
