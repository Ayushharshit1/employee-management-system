# Enterprise Employee Management System

[![Live App (Railway)](https://img.shields.io/badge/Live%20Demo-Railway-6366f1?style=flat-square)](https://frontend-production-f2eee860.up.railway.app)
[![GitHub Repository](https://img.shields.io/badge/GitHub-employee--management--system-181717?style=flat-square&logo=github)](https://github.com/Ayushharshit1/employee-management-system)

A full-stack **Enterprise Employee Management System (EMS)** built with **Java 21**, **Spring Boot 3.5**, **Spring Security + JWT**, **Flyway**, **MySQL 8**, and **React 18 + TypeScript + Vite + Tailwind CSS** for managing organizational headcount, departments, leave approvals, analytics reports, role-based access control, and immutable audit logs.

- **Live Production URL:** https://frontend-production-f2eee860.up.railway.app
- **GitHub Repository:** https://github.com/Ayushharshit1/employee-management-system

---

## Problem Statement

Growing organizations often rely on disconnected spreadsheets and ad-hoc email threads to track employee records, department assignments, leave balances, and approval trails. That approach lacks strict role isolation, leaves no auditable record of sensitive HR actions, and invites calculation errors or overlapping leave approvals. **Enterprise EMS** unifies workforce directory management, transactional leave-balance tracking, executive analytics, and security auditing into a single containerized web platform with verifiable server-side RBAC.

---

## Key Features
- **Authentication, Session Security & Password Rotation:** Admin-controlled user onboarding, BCrypt password hashing, stateless HS256 JWT access tokens (`15m`), SHA-256 hashed single-use refresh token rotation (`7d`) with replay-theft revocation, instant session invalidation via `tokenVersion`, sliding-window login rate limiting, and authenticated self-service password rotation (`POST /api/v1/auth/change-password`).
- **Employee Management:** Full CRUD, keyword search, filtering by department/designation/status, pagination, sorting, ownership checks, and restricted self-profile updates.
- **Department Management:** Organizational units with unique codes, employee assignments, and active-employee deactivation protection.
- **Leave Management:** Leave workflows (`CASUAL`, `SICK`, `EARNED`, `UNPAID`), configurable policy rules (past dates, weekend exclusion, negative balance), overlap detection, transactional balance deductions, non-self approval checks, and `@Version` optimistic locking.
- **Executive Analytics & Live Assistant:** Database `GROUP BY` / aggregate charts (`Recharts`), CSV/report visibility, live Spring Boot + MySQL **EMS Assistant** chatbot with role-aware query enforcement, collapsible grouped sidebar (`⌘B` / `Ctrl+B`), synchronized route browser-tab titles, and Light/Dark themes.
- **Immutable Audit Trail & Settings Diagnostics:** Admin-only security/HR event audit log and real-time `/actuator/health` API connectivity monitoring.

---

## Roles & Permissions

| Capability | `ROLE_ADMIN` | `ROLE_HR` | `ROLE_EMPLOYEE` |
|---|---|---|---|
| Overview & Live Analytics | Executive Summary | Executive Summary | Personal Summary & Balances |
| Employee Directory (CRUD & Search) | Full Access | Full Access | Denied (`403` / Self-Profile Only) |
| Department Management | Create / Update / Deactivate | Create / Update / Deactivate | Read-Only View |
| Leave Requests & Approvals | Approve / Reject / Allocate Quotas | Approve / Reject / Allocate Quotas | Apply / Cancel Pending Own Leaves |
| HR & Leave Reports | Full Access | Full Access | Denied (`403`) |
| Audit Logs & User/Role Management | Full Access | Denied (`403`) | Denied (`403`) |
| Profile & Password Rotation | System Identity & Password Rotation | Self Contact Info & Password Rotation | Self Contact Info & Password Rotation |

---

## System Architecture

```mermaid
flowchart LR
  Client["Browser (React 18 + TS SPA)"] -->|"HTTPS :443"| Nginx["frontend (Nginx Unprivileged :8080)\nStatic SPA + /api/ & /actuator/health proxy"]
  Nginx -->|"Private Network HTTP :8080"| Backend["app (Java 21 + Spring Boot 3.5.16)\nJWT · RBAC · Flyway · HikariCP"]
  Backend -->|"Private Network JDBC :3306"| DB["MySQL 8\nPersistent Volume (/var/lib/mysql)"]
```

## Technology Stack
- **Backend:** Java 21, Spring Boot 3.5.16, Spring Security, Spring Data JPA (Hibernate), Flyway (`flyway-mysql`), JJWT (`0.12.7`), Springdoc OpenAPI (`2.8.17`), Actuator, Maven
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS, React Router 7, Axios, Recharts, React Hook Form, Zod, Lucide React
- **Database:** MySQL 8
- **Testing:** JUnit 5, Mockito, MockMvc, Testcontainers (MySQL), Vitest, React Testing Library, Playwright
- **DevOps & Security:** Docker, Docker Compose, unprivileged Nginx, Railway, GitHub Actions CI, CodeQL, Dependabot

## Architecture, API & Engineering Docs
- [System Architecture](docs/architecture.md)
- [Database Schema & Migrations](docs/DATABASE.md) ([ER Diagram](docs/database-design.md))
- [REST API Reference](docs/API.md) & [curl Examples](docs/api-examples.md)
- [Security Architecture & Audit](docs/SECURITY.md)
- [Testing Guide](docs/TESTING.md)
- [Postman Collection](docs/postman_collection.json)
- [Cloud Deployment Guide (Railway / Render / Docker)](docs/deployment.md)
- [Encrypted MySQL Backup & Staging Restore Guide](docs/backup-and-restore.md)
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
| `PORT` | Platform-injected port override (Railway/containers) | `8080` |
| `AUTH_MAX_ATTEMPTS_PER_MINUTE` | Sliding-window login/refresh rate limit per IP | `30` |
| `VITE_API_BASE_URL` | Frontend build-time API base URL | `/api/v1` (Docker) |
| `API_UPSTREAM` | Nginx internal backend upstream URL | `http://app:8080` |
| `NGINX_RESOLVER` | Nginx dynamic DNS resolver IP | `127.0.0.11` |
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
| `PUBLIC_ACCESS_REQUEST_MAX_PER_MINUTE` | Sliding-window rate limit for public access requests & invitations | `10` |
| `TRUST_FORWARDED_HEADERS` | Trust `X-Forwarded-For` / `X-Real-IP` only from trusted proxies | `false` |
| `TRUSTED_PROXY_PREFIXES` | Comma-separated trusted proxy IP prefixes | `127.0.0.1,::1,0:0:0:0:0:0:0:1` |
| `NOTIFICATION_LOGIN_ENABLED` | Emit async login alert notifications on user sign-in | `true` |
| `NOTIFICATION_ADMIN_EMAIL` | Admin recipient for login alerts & new access requests | `BOOTSTRAP_ADMIN_EMAIL` |
| `NOTIFICATION_FROM_EMAIL` | Sender address for outbound SMTP notifications | `noreply@ems.local` |
| `APP_PUBLIC_URL` | Public frontend base URL used in invitation links | `http://localhost:3000` |
| `INVITATION_EXPIRATION_HOURS` | Single-use invitation lifetime in hours | `24` |
| `MAIL_HOST` | Optional SMTP host (empty falls back to structured log notifications) | `""` |

## Testing
Unit tests use JUnit 5 and Mockito (`com.ems.unit.*`). Integration tests use MockMvc and a shared Testcontainers MySQL 8 instance (`com.ems.integration.*`). Frontend tests use Vitest and React Testing Library (`frontend/src/test/*`).

```bash
# Run backend unit tests only (no Docker required)
mvn test -Dtest="com.ems.unit.*Test"

# Run all backend unit + integration tests (requires Docker Desktop running)
mvn clean verify

# Run integration tests against isolated local MySQL (ems_test_db, no Docker)
mvn test -Dspring.profiles.active=test,localtest -Dems.test.local-mysql=true

# Run frontend unit/component tests, audit, & production build
cd frontend && npm test && npm audit --omit=dev && npm run build

# Run Playwright E2E tests (requires backend + frontend running and E2E_ADMIN_EMAIL/PASSWORD)
cd frontend && npx playwright install chromium && npm run test:e2e
```

## Production Deployment (Railway)
Production runs as 3 isolated services (`frontend`, private `app`, and managed `MySQL` with `/var/lib/mysql` persistent storage) over Railway's private network (`app.railway.internal`):
- **Live App:** https://frontend-production-f2eee860.up.railway.app
- **Health Endpoint:** https://frontend-production-f2eee860.up.railway.app/actuator/health
- **Backups:** Supports Railway Pro snapshots + PITR or the encrypted off-site `mysqldump` pipeline in [.github/workflows/backup-mysql.yml](.github/workflows/backup-mysql.yml) and [docs/backup-and-restore.md](docs/backup-and-restore.md).

## CI/CD (GitHub Actions)
Every push/PR to `main` runs [.github/workflows/ci.yml](.github/workflows/ci.yml): validates compose config, runs unit & Testcontainers integration tests, audits/tests/builds the React frontend, runs CodeQL analysis, and builds both Docker images.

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
