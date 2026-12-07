# Contributing to Enterprise Employee Management System

Thank you for contributing to the Enterprise Employee Management System! Please follow these guidelines to keep code quality, database integrity, and security standards consistent.

## Local Setup

1. Review prerequisites and setup instructions in [README.md](README.md) and [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).
2. Run initial environment checks:
   ```bash
   ./scripts/setup.sh
   ```
3. Copy environment templates (`cp .env.example .env`, `cp frontend/.env.example frontend/.env`) and populate local values. **Never commit `.env`, `frontend/.env`, database dumps, API keys, or real passwords.**

## Architecture & Database Rules

- **Backend (`src/main/java/com/ems/<module>/`):** Keep modular boundaries (`controller`, `service`, `repository`, `entity`, `dto`, `mapper`).
- **Frontend (`frontend/src/`):** Keep typed API clients in `api/`, shared UI in `components/`, and page views in `pages/`.
- **Flyway Migrations (`src/main/resources/db/migration/`):** Always create a new versioned migration (`V<N>__description.sql`) for schema changes. Never modify an already-applied migration.

## Running Tests Before Submitting a PR

1. **Git whitespace & conflict check:**
   ```bash
   git diff --check
   ```
2. **Backend unit & Testcontainers integration tests:**
   ```bash
   mvn -B clean verify
   ```
   *(Or `-Dems.test.local-mysql=true` when targeting the local `ems_test_db` instance.)*
3. **Frontend tests, dependency audit, and production build:**
   ```bash
   cd frontend
   npm ci
   npm test
   npm run build
   npm audit --omit=dev
   ```
4. **Docker Compose validation:**
   ```bash
   docker compose config --quiet
   ```

## Pull Request Process

1. Create a feature or fix branch from `main`.
2. Ensure all automated tests pass and relevant documentation in `README.md` or `docs/` is updated.
3. Open a pull request against `main` using the PR template checklist and wait for CI checks (`backend`, `frontend`, `quality`, `docker`, and CodeQL) to pass.
