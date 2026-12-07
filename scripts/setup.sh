#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> Checking local macOS prerequisites..."
for cmd in java mvn mysql node npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: Required command '$cmd' is not installed or not in PATH."
    exit 1
  fi
done

echo "==> Checking MySQL service..."
if ! lsof -i :3306 >/dev/null 2>&1; then
  echo "MySQL does not appear to be listening on port 3306."
  echo "Attempting to start Homebrew MySQL..."
  brew services start mysql || true
fi

if [ ! -f "$ROOT_DIR/.env" ]; then
  cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
  echo "Created .env from .env.example. Update DB_PASSWORD and JWT_SECRET before starting."
fi

if [ ! -f "$ROOT_DIR/frontend/.env" ]; then
  cp "$ROOT_DIR/frontend/.env.example" "$ROOT_DIR/frontend/.env"
  echo "Created frontend/.env from frontend/.env.example."
fi

echo "==> Installing frontend dependencies..."
cd "$ROOT_DIR/frontend"
npm install

echo "==> Compiling backend..."
cd "$ROOT_DIR"
mvn -q test-compile

echo "Setup check complete."
echo "If MySQL 'ems_user' authentication is not yet configured, run:"
echo "  ./scripts/init-db.sh"
