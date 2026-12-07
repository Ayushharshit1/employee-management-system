# REST API Reference

Base URL: `/api/v1` (Swagger UI available at `/swagger-ui.html` when `springdoc.swagger-ui.enabled=true`).

All responses use `ApiResponse<T>` (`{ success, message, data, timestamp }`) or `ErrorResponse` (`{ success: false, message, errorCode, path, fieldErrors, timestamp }`).

See [api-examples.md](api-examples.md) and [postman_collection.json](postman_collection.json) for sample payloads.

## Endpoints by Module

### Authentication (`/api/v1/auth`)
- `POST /login` — Public (rate-limited). Returns `accessToken`, `refreshToken`, `expiresInSeconds`, `user`.
- `POST /refresh` — Public (rate-limited). Rotates refresh token and issues new access token.
- `POST /logout` — Authenticated. Revokes refresh tokens and increments `tokenVersion`.
- `GET /me` — Authenticated. Returns current `UserSummaryDto`.

### Users (`/api/v1/users`, `ROLE_ADMIN` only)
- `POST /` — Create user account and assign roles.
- `GET /` — Paginated user list.
- `GET /{id}` — Get user by ID.
- `PUT /{id}` — Update roles and active status (prevents self-deactivation).
- `PATCH /{id}/status` — Activate or deactivate user.

### Employees (`/api/v1/employees`)
- `POST /` (`ADMIN`, `HR`) — Create employee record.
- `GET /` (`ADMIN`, `HR`) — Search/filter/paginate (`search`, `departmentId`, `designation`, `status`).
- `GET /me` (Authenticated) — Get own linked employee profile.
- `GET /me/status` (Authenticated) — Returns `{ linked, employeeId }` without throwing `404` for unlinked accounts.
- `GET /{id}` (`ADMIN`, `HR`, or owner) — Get employee details.
- `PUT /{id}` (`ADMIN`, `HR`) — Update employee record.
- `PATCH /me` (Authenticated) — Update own `phone` and `address`.
- `PATCH /{id}/deactivate` (`ADMIN`, `HR`) — Soft-deactivate employee and disable linked login.

### Departments (`/api/v1/departments`)
- `POST /` (`ADMIN`) — Create department.
- `GET /` (`ADMIN`, `HR`, `EMPLOYEE`) — List departments (`activeOnly`, paginated).
- `GET /{id}` (`ADMIN`, `HR`, `EMPLOYEE`) — Get department details.
- `PUT /{id}` (`ADMIN`) — Update department.
- `PATCH /{id}/deactivate` (`ADMIN`) — Deactivate department (blocked if active employees assigned).
- `GET /{id}/employees` (`ADMIN`, `HR`) — List employees in department.
- `PATCH /{id}/employees/{employeeId}` (`ADMIN`, `HR`) — Assign employee to department.

### Leave Management (`/api/v1/leaves`)
- `POST /` (Authenticated) — Submit leave request.
- `GET /my` (Authenticated) — Paginated own leave requests.
- `GET /my/balances` (Authenticated) — Own annual balances (`year`).
- `GET /` (`ADMIN`, `HR`) — List all leave requests with optional `status` filter.
- `GET /pending` (`ADMIN`, `HR`) — List pending leave requests.
- `GET /balances` (`ADMIN`, `HR`) — View employee balances (`employeeId`, `year`).
- `GET /{id}` (Owner, `ADMIN`, `HR`) — View leave request by ID.
- `PATCH /{id}/approve` (`ADMIN`, `HR`) — Approve pending request and deduct paid balance transactionally (self-approval blocked).
- `PATCH /{id}/reject` (`ADMIN`, `HR`) — Reject pending request (self-rejection blocked).
- `PATCH /{id}/cancel` (Owner) — Cancel own pending request.
- `PUT /balances` (`ADMIN`, `HR`) — Allocate/update employee leave quota.

### Reporting (`/api/v1/reports`)
- `GET /employees/summary` (`ADMIN`, `HR`) — Total, active, inactive, and on-leave counts.
- `GET /employees/by-department` (`ADMIN`, `HR`) — Department-wise employee counts.
- `GET /employees/monthly-growth` (`ADMIN`, `HR`) — Monthly hires and cumulative headcount (`year`).
- `GET /leaves/summary` (`ADMIN`, `HR`) — Total, pending, approved, rejected, and cancelled counts.
- `GET /leaves/monthly` (`ADMIN`, `HR`) — Monthly leave counts and approved days (`year`).
- `GET /employees/{employeeId}/leaves` (`ADMIN`, `HR`, or owner) — Employee leave history.

### Audit Logs (`/api/v1/audit-logs`, `ROLE_ADMIN` only)
- `GET /` — Newest-first audit trail with optional `action` filter.
