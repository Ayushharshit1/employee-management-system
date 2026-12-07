#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f "$ROOT_DIR/.env" ]; then
  echo "ERROR: Missing .env file. Copy .env.example to .env first."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source "$ROOT_DIR/.env"
set +a

if [ -z "${DB_PASSWORD:-}" ] || [[ "$DB_PASSWORD" == change_me* ]]; then
  echo "ERROR: Set a strong DB_PASSWORD in .env before running init-db.sh."
  exit 1
fi

TEST_PW="${TEST_DB_PASSWORD:-$DB_PASSWORD}"

echo "==> Initializing ems_db / ems_user and ems_test_db / ems_test_user in MySQL..."
read -rsp "Enter MySQL root password: " ROOT_PW
echo ""

{
  printf "SET @ems_db_password = '%s';\n" "${DB_PASSWORD//\'/\'\'}"
  printf "SET @ems_test_password = '%s';\n" "${TEST_PW//\'/\'\'}"
  cat "$ROOT_DIR/scripts/mysql-init.sql"
} | MYSQL_PWD="$ROOT_PW" mysql -h "${DB_HOST:-localhost}" -P "${DB_PORT:-3306}" -u root

unset ROOT_PW

echo "==> Verifying ems_user connectivity to ems_db..."
MYSQL_PWD="$DB_PASSWORD" mysql -h "${DB_HOST:-localhost}" -P "${DB_PORT:-3306}" -u "${DB_USERNAME:-ems_user}" -e "SELECT CURRENT_USER(), DATABASE();" "${DB_NAME:-ems_db}"
echo "MySQL initialization succeeded."
