#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

PORT="${SERVER_PORT:-8080}"
echo "==> Checking Backend Health (http://localhost:${PORT}/actuator/health)..."
curl -fsS "http://localhost:${PORT}/actuator/health" && echo ""

echo "==> Checking Swagger UI (http://localhost:${PORT}/swagger-ui.html)..."
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:${PORT}/swagger-ui.html")
echo "Swagger UI HTTP status: ${STATUS}"

echo "==> Checking Frontend Dev Server (http://localhost:5173)..."
FE_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:5173")
echo "Frontend HTTP status: ${FE_STATUS}"
