# Database Schema & Migration Guide

See [database-design.md](database-design.md) for the full Mermaid ER diagram.

## Engine & Flyway Configuration
- **Database:** MySQL 8.x / 9.x (`InnoDB`, `utf8mb4_unicode_ci`)
- **Migrations:** Flyway (`src/main/resources/db/migration/`)
  - `V1__init_schema.sql` — Creates `users`, `roles`, `user_roles`, `departments`, `employees`, `leave_balances`, `leave_requests`, `refresh_tokens`, and `audit_logs` with foreign keys, unique constraints, and composite indexes.
  - `V2__seed_roles.sql` — Seeds fixed application roles: `ROLE_ADMIN`, `ROLE_HR`, `ROLE_EMPLOYEE`.
- **Hibernate Validation:** `spring.jpa.hibernate.ddl-auto=validate` verifies entity mappings against Flyway migrations on every startup (`open-in-view: false`, `default_batch_fetch_size: 25`).

## Core Tables & Indexes
| Table | Unique Keys | Secondary Indexes |
|---|---|---|
| `users` | `email` | — |
| `roles` | `name` | — |
| `departments` | `department_code` | — |
| `employees` | `user_id`, `employee_code`, `email` | `(department_id, employment_status)`, `(designation)`, `(last_name, first_name)` |
| `leave_balances` | `(employee_id, leave_type, leave_year)` | Optimistic locking (`version`) |
| `leave_requests` | — | `(employee_id, status, start_date, end_date)`, `(status, applied_at)`, optimistic locking (`version`) |
| `refresh_tokens` | `token_hash` | `(user_id, revoked)` |
| `audit_logs` | — | `(created_at, action)`, `(actor_user_id)` |

## Rules for Schema Changes
1. Never modify an already-applied migration (`V1__...`, `V2__...`).
2. Add a new versioned migration (`V3__description.sql`) and update JPA entities accordingly.
3. Verify locally against `ems_test_db` (`mvn clean test -Dems.test.local-mysql=true`).
