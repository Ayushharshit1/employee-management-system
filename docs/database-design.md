# Database Design & Flyway Migrations

## Overview
- **Database Engine:** MySQL 8 (`InnoDB`, `utf8mb4_unicode_ci`)
- **Migration Tool:** Flyway (`src/main/resources/db/migration/`)
- **JPA Validation:** `spring.jpa.hibernate.ddl-auto=validate` ensures Hibernate verifies all `@Entity` mappings against the Flyway-created schema at startup without ever altering tables automatically.

## ER Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned_to
    USERS ||--o| EMPLOYEES : links_to
    USERS ||--o{ REFRESH_TOKENS : owns
    USERS ||--o{ LEAVE_REQUESTS : reviews
    DEPARTMENTS ||--o{ EMPLOYEES : contains
    EMPLOYEES ||--o{ LEAVE_REQUESTS : submits
    EMPLOYEES ||--o{ LEAVE_BALANCES : tracks

    USERS {
        bigint id PK
        varchar email UK
        varchar password_hash
        boolean active
        int token_version
        datetime created_at
        datetime updated_at
    }

    ROLES {
        bigint id PK
        varchar name UK
    }

    USER_ROLES {
        bigint user_id PK,FK
        bigint role_id PK,FK
    }

    DEPARTMENTS {
        bigint id PK
        varchar department_name
        varchar department_code UK
        varchar description
        boolean active
        datetime created_at
        datetime updated_at
    }

    EMPLOYEES {
        bigint id PK
        bigint user_id UK,FK
        varchar employee_code UK
        varchar first_name
        varchar last_name
        varchar email UK
        varchar phone
        date date_of_birth
        date date_of_joining
        varchar designation
        bigint department_id FK
        varchar employment_status
        varchar address
        datetime created_at
        datetime updated_at
    }

    LEAVE_BALANCES {
        bigint id PK
        bigint employee_id FK
        varchar leave_type
        int leave_year
        decimal allocated_days
        decimal used_days
        decimal remaining_days
        bigint version
        datetime created_at
        datetime updated_at
    }

    LEAVE_REQUESTS {
        bigint id PK
        bigint employee_id FK
        varchar leave_type
        date start_date
        date end_date
        decimal number_of_days
        varchar reason
        varchar status
        bigint reviewed_by FK
        varchar reviewer_comment
        datetime applied_at
        datetime reviewed_at
        bigint version
    }

    REFRESH_TOKENS {
        bigint id PK
        bigint user_id FK
        varchar token_hash UK
        datetime expires_at
        boolean revoked
        datetime created_at
    }

    AUDIT_LOGS {
        bigint id PK
        bigint actor_user_id
        varchar actor_email
        varchar action
        varchar target_type
        varchar target_id
        text details
        datetime created_at
    }
```

## Migrations
| Version | File | Description |
|---|---|---|
| `V1` | `V1__init_schema.sql` | Creates all 9 core tables, foreign keys, unique constraints, and indexes. |
| `V2` | `V2__seed_roles.sql` | Seeds fixed application roles (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_EMPLOYEE`). |

## Performance & Concurrency Notes
- **Lazy Loading by Default:** All `@ManyToOne` and `@OneToOne` relationships use `FetchType.LAZY`, paired with targeted `@EntityGraph` annotations on repository methods that need parent/detail records.
- **No Open Session in View:** `spring.jpa.open-in-view=false` prevents hidden database queries during JSON serialization.
- **Optimistic Locking:** Both `leave_balances` and `leave_requests` carry a `version` column (`@Version`) so concurrent approval attempts fail safely instead of corrupting balances.
