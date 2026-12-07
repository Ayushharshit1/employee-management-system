# System Architecture & Security Checklist

## High-Level Architecture

```mermaid
flowchart LR
    Browser["React 18 + TypeScript SPA (Vite / Nginx)"] -->|"HTTPS + Bearer JWT"| RL["AuthRateLimitFilter"]
    RL -->|"POST /auth/login, /refresh"| Filter["JwtAuthenticationFilter"]
    Browser -->|"HTTPS + Bearer JWT"| Filter
    Filter -->|"Sets SecurityContext"| Sec["Spring Security (@PreAuthorize RBAC)"]
    Sec --> Ctrl["REST Controllers (/api/v1/*)"]
    Ctrl --> Svc["Service Layer (@Transactional)"]
    Svc --> Repo["Spring Data JPA Repositories"]
    Svc --> Audit["AuditService"]
    Repo --> DB[("MySQL 8 / 9 (Flyway Managed)")]
    Audit --> DB
```

## Module Breakdown (Modular Monolith)
- **`auth` & `security`**: Stateless JWT access tokens (`HS256`), SHA-256 hashed refresh tokens with rotation, immediate logout/deactivation via `tokenVersion`, BCrypt hashing, and JSON `401`/`403` error handlers.
- **`user`**: Admin-only onboarding, role assignment, and account activation/deactivation.
- **`employee`**: HR/Admin employee CRUD, dynamic Criteria filtering (`EmployeeSpecification`), pagination, and restricted self-service profile updates.
- **`department`**: Department CRUD, employee assignment, and active-employee deactivation guard.
- **`leave`**: Configurable leave policy calculator, overlap validation, self-approval prevention, and `@Version` optimistic locking on leave balances/requests.
- **`reporting`**: SQL `GROUP BY` and `COUNT`/`SUM` projections for HR dashboards.
- **`audit`**: Transactional, non-sensitive audit trail restricted to `ADMIN`.

## Security Checklist
- [x] Passwords hashed with `BCryptPasswordEncoder` (never stored or logged in plain text)
- [x] JWT signing secret loaded from `JWT_SECRET` environment variable (minimum 256 bits)
- [x] Refresh tokens stored as SHA-256 hashes and rotated on every use with replay revocation
- [x] Access tokens invalidated immediately on logout or deactivation via `tokenVersion`
- [x] Role-based access (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_EMPLOYEE`) + service-level ownership checks (IDOR prevention)
- [x] Separate request DTOs prevent mass assignment (e.g., `UpdateOwnProfileRequest`)
- [x] Jakarta Bean Validation (`@Valid`) on all request bodies
- [x] Safe JSON error responses (`GlobalExceptionHandler`) with `include-stacktrace: never`
- [x] Explicit CORS origin allowlist (`CORS_ALLOWED_ORIGINS`)
- [x] `ddl-auto: validate` + Flyway migrations (never `update` in production)
- [x] Non-root Docker container user (`emsuser`)
- [ ] HTTPS / TLS termination configured at cloud load balancer / reverse proxy (Phase 13)
- [ ] Least-privilege production database user and automated backups (Phase 13)
