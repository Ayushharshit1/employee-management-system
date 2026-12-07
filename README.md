# Enterprise Employee Management System

A backend REST API for managing employees, departments, leave workflows, role-based access control, HR reporting, and audit logs using **Java 21**, **Spring Boot 3.5**, **Spring Security + JWT**, **Flyway**, and **MySQL 8**.

> **Status:** Complete across all 13 implementation phases (ready for local test verification, GitHub push, and Railway/Render deployment).

## Features
- **Authentication & RBAC:** Admin-controlled user onboarding, BCrypt password hashing, stateless HS256 JWT access tokens, SHA-256 hashed refresh-token rotation, immediate logout/deactivation via `tokenVersion`, and `ADMIN` / `HR` / `EMPLOYEE` permissions.
- **Employee Management:** Full CRUD, keyword search, filtering by department/designation/status, pagination, sorting, ownership checks, and restricted self-profile updates.
- **Department Management:** Department CRUD, employee assignment, and active-employee deactivation protection.
- **Leave Management:** Leave submission (`CASUAL`, `SICK`, `EARNED`, `UNPAID`), configurable policy rules (past dates, weekend exclusion, negative balance), overlap detection, transactional balance deductions, non-self approval checks, and `@Version` optimistic locking.
- **Reporting & Audit Trail:** Database `GROUP BY` / aggregate queries for HR summaries and admin-only audit logs.

## Technology Stack
- **Language & Framework:** Java 21, Spring Boot 3.5.16, Maven
- **Frontend Dashboard:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Recharts, React Hook Form, Zod, Lucide React
- **Database & Migrations:** MySQL 8/9, Spring Data JPA (Hibernate), Flyway
- **Security:** Spring Security, JJWT (`0.12.7`), BCrypt
- **API Docs:** Springdoc OpenAPI / Swagger UI (`2.8.17`)
- **Testing:** JUnit 5, Mockito, MockMvc, Testcontainers (MySQL), Vitest, React Testing Library
- **DevOps & CI:** Docker, Docker Compose, GitHub Actions

## Architecture, API & Engineering Docs
- [System Architecture](docs/architecture.md)
- [Database Schema & Migrations](docs/DATABASE.md) ([ER Diagram](docs/database-design.md))
- [REST API Reference](docs/API.md) & [curl Examples](docs/api-examples.md)
- [Security Architecture & Audit](docs/SECURITY.md)
- [Testing Guide](docs/TESTING.md)
- [Postman Collection](docs/postman_collection.json)
- [Cloud Deployment Guide (Railway / Render / Docker)](docs/deployment.md)
- [Contributing Guide](docs/CONTRIBUTING.md)

## Prerequisites (macOS)
- Java 21 (`brew install openjdk@21`)
- Maven (`brew install maven`)
- Docker Desktop (`brew install --cask docker`) or local MySQL 8

## Local Setup (macOS Without Docker)
1. Enter the project directory and copy `.env.example` and `frontend/.env.example`:
   ```bash
   cd employee-management-system
   cp -n .env.example .env
   cp -n frontend/.env.example frontend/.env
   ```
2. Update `DB_PASSWORD`, `JWT_SECRET`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD` in `.env` (and set `DEV_SEED_USER_PASSWORD` if you want dev sample HR/Employee login accounts).
3. Ensure MySQL is running and initialize `ems_db`/`ems_user` (and `ems_test_db`/`ems_test_user`) using `.env`:
   ```bash
   ./scripts/init-db.sh
   ```
4. Run the setup check:
   ```bash
   ./scripts/setup.sh
   ```
5. **Terminal 1 — Start Spring Boot Backend (`http://localhost:8080`):**
   ```bash
   ./scripts/start-backend.sh
   ```
6. **Terminal 2 — Start React Dashboard (`http://localhost:5173`):**
   ```bash
   ./scripts/start-frontend.sh
   ```
7. Open in your browser:
   - **Dashboard:** `http://localhost:5173`
   - **Swagger UI (`dev` profile):** `http://localhost:8080/swagger-ui.html`
   - **Health Check:** `./scripts/health-check.sh`

## Docker & Local Stack
Run MySQL 8, Spring Boot API, and the Nginx-hosted React frontend together:
```bash
cp -n .env.example .env
# Edit .env with real DB_PASSWORD, MYSQL_ROOT_PASSWORD, JWT_SECRET, and BOOTSTRAP_ADMIN_*
docker compose up --build -d
docker compose ps
```
Default Docker Compose ports:
- **Frontend (Nginx):** `http://localhost:3000` (proxies `/api/` internally to `app:8080`)
- **Backend API:** `http://127.0.0.1:8081` (avoids colliding with local Spring Boot dev on `8080`)
- **MySQL 8:** bound locally to `127.0.0.1:3307` (avoiding collisions with local Homebrew MySQL on `3306`)

Verify health:
```bash
curl -i http://localhost:3000/actuator/health
```

## Environment Variables
| Variable | Description | Default (`dev`) |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | Active Spring profile (`dev` or `prod`) | `dev` |
| `SERVER_PORT` | HTTP server port | `8080` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_NAME` | MySQL database name | `ems_db` |
| `DB_USERNAME` | MySQL username | `ems_user` |
| `DB_PASSWORD` | MySQL password | `ems_dev_password` |
| `MYSQL_ROOT_PASSWORD` | MySQL root password for Docker Compose | — |
| `DB_URL` | Full JDBC URL (used in `prod` profile) | — |
| `JWT_SECRET` | Secret key for signing JWTs (min 32 chars) | Required |
| `JWT_ACCESS_EXPIRATION_MS` | Access token lifetime in ms | `900000` (15m) |
| `JWT_REFRESH_EXPIRATION_MS` | Refresh token lifetime in ms | `604800000` (7d) |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:3000,http://localhost:5173` |
| `LEAVE_ALLOW_PAST_DATES` | Allow applying for past leave dates | `false` |
| `LEAVE_ALLOW_NEGATIVE_BALANCE` | Allow negative paid leave balances | `false` |
| `LEAVE_EXCLUDE_WEEKENDS` | Exclude Saturdays/Sundays from leave day count | `false` |
| `LEAVE_DEFAULT_CASUAL_QUOTA` | Default annual CASUAL leave days | `12.0` |
| `LEAVE_DEFAULT_SICK_QUOTA` | Default annual SICK leave days | `10.0` |
| `LEAVE_DEFAULT_EARNED_QUOTA` | Default annual EARNED leave days | `15.0` |
| `BOOTSTRAP_ADMIN_EMAIL` | Optional email for one-time initial admin creation | — |
| `BOOTSTRAP_ADMIN_PASSWORD` | Optional password for one-time initial admin creation | — |
| `DEV_SEED_ENABLED` | Enable dev-only sample seed data when DB is empty | `false` |
| `DEV_SEED_USER_PASSWORD` | Password for dev sample HR/Employee login accounts | — |
| `SWAGGER_ENABLED` | Enable Swagger UI in `prod` profile (`false` in real prod) | `false` |

## Testing
Unit tests use JUnit 5 and Mockito (`com.ems.unit.*`). Integration tests use MockMvc and a shared Testcontainers MySQL 8 instance (`com.ems.integration.*`). Frontend tests use Vitest and React Testing Library (`frontend/src/test/*`).

```bash
# Run backend unit tests only (no Docker required)
mvn test -Dtest="com.ems.unit.*Test"

# Run all backend unit + integration tests (requires Docker Desktop running)
mvn clean verify

# Run integration tests against isolated local MySQL (ems_test_db, no Docker)
mvn test -Dspring.profiles.active=test,localtest -Dems.test.local-mysql=true

# Run frontend unit/component tests & production build
cd frontend && npm test && npm run build

# Run Playwright E2E tests (requires backend + frontend running and E2E_ADMIN_EMAIL/PASSWORD)
cd frontend && npx playwright install chromium && npm run test:e2e
```

## CI/CD (GitHub Actions)
Every push/PR to `main` runs [.github/workflows/ci.yml](.github/workflows/ci.yml): compiles with Java 21, runs unit tests, runs Testcontainers integration tests, packages the JAR, uploads test reports/artifacts, and builds the Docker image.

## Security Notes
- Never commit `.env`, `frontend/.env`, or real production credentials.
- All endpoints validate payloads via Jakarta Validation and enforce permissions server-side.
- Stack traces and internal SQL errors are suppressed in API responses.
- **Frontend Token Handling:** The backend uses stateless Bearer JWT authentication (`/api/v1/auth/login` and rotating `/api/v1/auth/refresh` tokens) rather than HttpOnly cookies. The React client keeps tokens in memory and `sessionStorage` (never `localStorage`, and passwords are never stored client-side). For hardened production deployments, migrating refresh tokens to `HttpOnly; Secure; SameSite=Strict` cookies is recommended.

## Screenshots
| Overview (Light Mode) | Overview (Dark Mode) |
|---|---|
| ![Executive Dashboard Light](docs/screenshots/dashboard-light.png) | ![Executive Dashboard Dark](docs/screenshots/dashboard-dark.png) |

| HR & Leave Reports |
|---|
| ![HR & Leave Reports](docs/screenshots/reports.png) |

## Future Improvements
- Attendance tracking module and biometric/timesheet integration
- Email notifications on leave approval/rejection
- Scheduled annual leave quota rollover job
