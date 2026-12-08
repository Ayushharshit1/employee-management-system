# Production Deployment Guide (Railway / Render + Managed MySQL 8)

This guide covers deploying the containerized Spring Boot API (`Dockerfile`) with a managed MySQL 8 database using **Railway** (easiest all-in-one MySQL 8 + Docker) or **Render** (Docker web service + managed MySQL 8 such as Aiven/Railway MySQL).

---

## 1. Pre-Deployment Security Preparation

1. **Generate a strong production JWT secret** (at least 256 bits):
   ```bash
   openssl rand -base64 48
   ```
2. **Create a least-privilege MySQL application user** (run once as DB admin on your managed MySQL 8 instance):
   ```sql
   CREATE DATABASE IF NOT EXISTS ems_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER IF NOT EXISTS 'ems_app'@'%' IDENTIFIED BY '<STRONG_RANDOM_DB_PASSWORD>';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
     ON ems_prod.* TO 'ems_app'@'%';
   FLUSH PRIVILEGES;
   ```
   > **Why?** Giving the app user permissions on `ems_prod.*` only (instead of `root` or `GRANT ALL ON *.*`) limits blast radius if credentials are ever rotated or exposed.

3. **Enable Automated Database Backups**:
   - On Railway MySQL / managed MySQL providers (Aiven, RDS, etc.), turn on daily automated backups and point-in-time recovery before opening traffic.

---

## 2. Option A: Deploy on Railway (Recommended)

1. Push your repository to GitHub (`main` branch).
2. In [Railway](https://railway.app), click **New Project -> Deploy from GitHub repo** and select `employee-management-system`.
   - Railway automatically detects the root `Dockerfile` and builds the multi-stage image.
3. Click **+ New -> Database -> Add MySQL** in the same Railway project.
4. Open your Spring Boot service -> **Variables** and add:
   ```text
   SPRING_PROFILES_ACTIVE=prod
   DB_URL=jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/${{MySQL.MYSQLDATABASE}}?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
   DB_USERNAME=${{MySQL.MYSQLUSER}}
   DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
   JWT_SECRET=<paste-output-of-openssl-rand>
   JWT_ACCESS_EXPIRATION_MS=900000
   JWT_REFRESH_EXPIRATION_MS=604800000
   CORS_ALLOWED_ORIGINS=https://your-frontend-domain.com
   SWAGGER_ENABLED=false
   BOOTSTRAP_ADMIN_EMAIL=admin@yourcompany.com
   BOOTSTRAP_ADMIN_PASSWORD=<strong-initial-admin-password>
   ```
   *(If connecting over a public MySQL endpoint instead of Railway's private network, use `sslMode=REQUIRED` instead of `useSSL=false`.)*
5. Under **Settings -> Healthcheck Path**, set `/actuator/health`.
6. Under **Settings -> Networking**, generate a public domain (`https://<app>.up.railway.app`). Railway terminates **HTTPS/TLS** automatically at its edge proxy.

---

## 3. Option B: Deploy on Render (Docker Service + Managed MySQL)

1. Create a managed MySQL 8 instance (e.g., Aiven for MySQL free/starter tier or Railway MySQL) and run the least-privilege SQL from Section 1.
2. In [Render](https://render.com), click **New -> Web Service -> Build and deploy from a Git repository**.
3. Select **Docker** as the Runtime (`Dockerfile` at repo root).
4. Set **Health Check Path** to `/actuator/health`.
5. Add Environment Variables under **Environment**:
   - `SPRING_PROFILES_ACTIVE=prod`
   - `DB_URL=jdbc:mysql://<HOST>:<PORT>/ems_prod?sslMode=REQUIRED&serverTimezone=UTC`
   - `DB_USERNAME=ems_app`
   - `DB_PASSWORD=<STRONG_RANDOM_DB_PASSWORD>`
   - `JWT_SECRET=<paste-output-of-openssl-rand>`
   - `CORS_ALLOWED_ORIGINS=https://your-frontend-domain.com`
   - `SWAGGER_ENABLED=false`
   - `BOOTSTRAP_ADMIN_EMAIL=admin@yourcompany.com`
   - `BOOTSTRAP_ADMIN_PASSWORD=<strong-initial-admin-password>`
6. Render automatically provisions HTTPS (`https://<service>.onrender.com`).

---

## 4. Frontend Production Deployment (Docker / Nginx)
A multi-stage production container is provided at `frontend/Dockerfile` with `frontend/nginx.conf` (SPA fallback + security headers):
```bash
docker build -t ems-frontend ./frontend --build-arg VITE_API_BASE_URL=https://api.yourcompany.com/api/v1
```
Place both the frontend Nginx container and Spring Boot backend behind an HTTPS reverse proxy (e.g., Caddy, Nginx, Cloudflare, Railway, or Render) so all traffic and Bearer JWT headers are encrypted in transit. Keep MySQL bound privately (never expose port `3306` publicly).

## 5. Post-Deploy Cleanup & Verification
1. **Remove bootstrap password after first startup**:
   - Once the initial `ROLE_ADMIN` account is created on the first boot, remove `BOOTSTRAP_ADMIN_PASSWORD` (and `BOOTSTRAP_ADMIN_EMAIL`) from your cloud environment variables and log in to create individual admin/HR accounts.
2. **Verify Logs**:
   - Confirm Flyway logs `Successfully applied 3 migrations` (or schema up-to-date through `V3`) and `Started EmsApplication` with zero stack traces.
   - Optional notifications & onboarding: set `APP_PUBLIC_URL`, `NOTIFICATION_ADMIN_EMAIL`, `TRUST_FORWARDED_HEADERS=true` (when behind Railway/Render proxy), and `MAIL_HOST` / `MAIL_PORT` / `MAIL_USERNAME` / `MAIL_PASSWORD` if SMTP email alerts are desired.
3. **Smoke-Test Production Endpoints** (replace `<PROD_URL>` with your HTTPS domain):
   ```bash
   # 1. Health check (expect {"status":"UP"})
   curl -i https://<PROD_URL>/actuator/health

   # 2. Confirm Swagger UI is disabled in prod (expect 404/401/403)
   curl -i https://<PROD_URL>/swagger-ui.html

   # 3. Login as Admin
   curl -s -X POST https://<PROD_URL>/api/v1/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@yourcompany.com","password":"<strong-initial-admin-password>"}'

   # 4. Create Department, Employee, and test Reporting + Audit Logs
   curl -H "Authorization: Bearer <ADMIN_ACCESS_TOKEN>" \
     https://<PROD_URL>/api/v1/reports/employees/summary

   curl -H "Authorization: Bearer <ADMIN_ACCESS_TOKEN>" \
     https://<PROD_URL>/api/v1/audit-logs
   ```
