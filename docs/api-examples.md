# API Examples

## Base URL
- Local: `http://localhost:8080`
- Swagger UI (`dev` profile): `http://localhost:8080/swagger-ui.html`

## Health Check (Actuator)
```bash
curl -i http://localhost:8080/actuator/health
```

---

## Phase 4: Authentication & User Management

### 1. Login (`/api/v1/auth/login`)
```bash
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@ems.local",
    "password": "<BOOTSTRAP_ADMIN_PASSWORD>"
  }'
```

### 2. Get Current User (`/api/v1/auth/me`)
```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" \
  http://localhost:8080/api/v1/auth/me
```

### 3. Refresh Token Rotation (`/api/v1/auth/refresh`)
```bash
curl -X POST http://localhost:8080/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "<REFRESH_TOKEN>"
  }'
```

### 4. Logout (`/api/v1/auth/logout`)
```bash
curl -X POST http://localhost:8080/api/v1/auth/logout \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### 5. Create User Account (`ADMIN` only — `/api/v1/users`)
```bash
curl -X POST http://localhost:8080/api/v1/users \
  -H "Authorization: Bearer <ADMIN_ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "hr@ems.local",
    "password": "<HR_USER_PASSWORD>",
    "roles": ["ROLE_HR"],
    "active": true
  }'
```

### 6. List Users (`ADMIN` only)
```bash
curl -H "Authorization: Bearer <ADMIN_ACCESS_TOKEN>" \
  "http://localhost:8080/api/v1/users?page=0&size=10&sort=id,asc"
```

### 7. Activate / Deactivate User (`ADMIN` only)
```bash
curl -X PATCH http://localhost:8080/api/v1/users/2/status \
  -H "Authorization: Bearer <ADMIN_ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "active": false }'
```

---

## Phase 5: Employee Management

### 1. Create Employee (`ADMIN` or `HR`)
```bash
curl -X POST http://localhost:8080/api/v1/employees \
  -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "employeeCode": "EMP-1001",
    "firstName": "Aarav",
    "lastName": "Patel",
    "email": "aarav.patel@ems.local",
    "phone": "+1-555-0101",
    "dateOfBirth": "1997-04-12",
    "dateOfJoining": "2025-01-15",
    "designation": "Backend Engineer",
    "departmentId": 1,
    "employmentStatus": "ACTIVE",
    "address": "Austin, TX",
    "userId": 2
  }'
```

### 2. Search, Filter & Paginate Employees (`ADMIN` or `HR`)
```bash
curl -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  "http://localhost:8080/api/v1/employees?search=aarav&departmentId=1&status=ACTIVE&page=0&size=10&sort=firstName,asc"
```

### 3. Get Own Profile (`EMPLOYEE` / `HR` / `ADMIN`)
```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" \
  http://localhost:8080/api/v1/employees/me
```

### 4. Update Own Permitted Personal Info (`phone` and `address` only)
```bash
curl -X PATCH http://localhost:8080/api/v1/employees/me \
  -H "Authorization: Bearer <EMPLOYEE_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+1-555-0199",
    "address": "456 Oak Ave, Austin, TX"
  }'
```

### 5. Deactivate Employee (`ADMIN` or `HR`)
```bash
curl -X PATCH http://localhost:8080/api/v1/employees/1/deactivate \
  -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>"
```

---

## Phase 6: Department Management

### 1. Create Department (`ADMIN` only)
```bash
curl -X POST http://localhost:8080/api/v1/departments \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "departmentName": "Engineering",
    "departmentCode": "ENG",
    "description": "Platform and backend engineering"
  }'
```

### 2. List Departments (`ADMIN`, `HR`, or `EMPLOYEE`)
```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" \
  "http://localhost:8080/api/v1/departments?activeOnly=true&page=0&size=10"
```

### 3. Assign Employee to Department (`ADMIN` or `HR`)
```bash
curl -X PATCH http://localhost:8080/api/v1/departments/2/employees/1 \
  -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>"
```

### 4. View Department Employees (`ADMIN` or `HR`)
```bash
curl -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  "http://localhost:8080/api/v1/departments/2/employees?page=0&size=10"
```

### 5. Deactivate Department (`ADMIN` only — blocked if active employees exist)
```bash
curl -X PATCH http://localhost:8080/api/v1/departments/1/deactivate \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

---

## Phase 7: Leave Management

### 1. Apply for Leave (Authenticated Employee)
```bash
curl -X POST http://localhost:8080/api/v1/leaves \
  -H "Authorization: Bearer <EMPLOYEE_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "leaveType": "CASUAL",
    "startDate": "2027-02-10",
    "endDate": "2027-02-12",
    "reason": "Family function"
  }'
```

### 2. View Own Leave History & Balances
```bash
curl -H "Authorization: Bearer <EMPLOYEE_TOKEN>" \
  "http://localhost:8080/api/v1/leaves/my?page=0&size=10"

curl -H "Authorization: Bearer <EMPLOYEE_TOKEN>" \
  "http://localhost:8080/api/v1/leaves/my/balances?year=2027"
```

### 3. View Pending Requests (`ADMIN` or `HR`)
```bash
curl -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  "http://localhost:8080/api/v1/leaves/pending?page=0&size=10"
```

### 4. Approve or Reject Leave (`ADMIN` or `HR`, non-self only)
```bash
curl -X PATCH http://localhost:8080/api/v1/leaves/1/approve \
  -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "comment": "Approved, enjoy your time off" }'

curl -X PATCH http://localhost:8080/api/v1/leaves/1/reject \
  -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "comment": "Sprint deadline conflict" }'
```

### 5. Cancel Own Pending Leave
```bash
curl -X PATCH http://localhost:8080/api/v1/leaves/1/cancel \
  -H "Authorization: Bearer <EMPLOYEE_TOKEN>"
```

---

## Phase 8: Reporting

### 1. Employee Summary (`ADMIN` or `HR`)
```bash
curl -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  http://localhost:8080/api/v1/reports/employees/summary
```

### 2. Department-Wise Employee Counts (`ADMIN` or `HR`)
```bash
curl -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  http://localhost:8080/api/v1/reports/employees/by-department
```

### 3. Leave Summary & Monthly Statistics (`ADMIN` or `HR`)
```bash
curl -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  http://localhost:8080/api/v1/reports/leaves/summary

curl -H "Authorization: Bearer <HR_OR_ADMIN_TOKEN>" \
  "http://localhost:8080/api/v1/reports/leaves/monthly?year=2027"
```

### 4. Employee Leave History Report (`ADMIN`/`HR` or own `EMPLOYEE`)
```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" \
  "http://localhost:8080/api/v1/reports/employees/1/leaves?page=0&size=10"
```

---

## Phase 9: Audit Logs (`ADMIN` only)

### List & Filter Audit Trail
```bash
curl -H "Authorization: Bearer <ADMIN_TOKEN>" \
  "http://localhost:8080/api/v1/audit-logs?action=LEAVE_APPROVED&page=0&size=25"
```
