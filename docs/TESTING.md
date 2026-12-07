# Testing Guide

## 1. Backend Unit Tests (No Database Required)
Runs JUnit 5 + Mockito tests (`com.ems.unit.*`):
```bash
mvn test -Dtest="com.ems.unit.*Test"
```

## 2. Backend Integration Tests (Isolated Local MySQL `ems_test_db`)
Uses `ems_test_db` and `ems_test_user` (never touches `ems_db`):
```bash
set -a && source .env && set +a
mvn clean test -Dems.test.local-mysql=true
```

## 3. Backend Integration Tests (Testcontainers / Docker)
When Docker Desktop is running:
```bash
mvn clean verify
```

## 4. Frontend Component Tests & Production Build
Runs Vitest + React Testing Library (`frontend/src/test/*`) and TypeScript + Vite build:
```bash
cd frontend
npm test
npm run build
```

## 5. End-to-End Browser Tests (Playwright Chromium)
Requires backend (`8080`) and frontend (`5173`) running:
```bash
cd frontend
npx playwright install chromium
set -a && source ../.env && set +a
E2E_ADMIN_EMAIL="$BOOTSTRAP_ADMIN_EMAIL" E2E_ADMIN_PASSWORD="$BOOTSTRAP_ADMIN_PASSWORD" npm run test:e2e
```
