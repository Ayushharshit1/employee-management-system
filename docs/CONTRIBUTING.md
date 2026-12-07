# Contributing Guide

## Development Workflow
1. Ensure local setup passes (`./scripts/setup.sh`).
2. Never commit `.env`, `frontend/.env`, database dumps, or real credentials.
3. Follow modular package boundaries:
   - Backend (`src/main/java/com/ems/<module>/`): `controller`, `service`, `repository`, `entity`, `dto`, `mapper`.
   - Frontend (`frontend/src/`): typed API services in `api/`, reusable UI in `components/`, routes in `pages/`.
4. Schema changes must be added as a new Flyway migration (`V<N>__description.sql`). Never edit applied migrations.
5. Before opening a PR or checkpointing:
   - Run backend unit + integration tests: `mvn clean test -Dems.test.local-mysql=true`
   - Run frontend tests & build: `cd frontend && npm test && npm run build`
   - Update relevant documentation in `docs/` and `README.md`.
