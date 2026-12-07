# Security Architecture & Audit Summary

## Backend Controls
- **Authentication:** Stateless HMAC-SHA256 JWT access tokens (`JwtService` enforces `>= 32` byte secret via `JWT_SECRET`).
- **Immediate Revocation:** Each user stores `token_version` (`tv` claim). Logging out or deactivating a user increments `token_version` and revokes refresh tokens in MySQL (`JwtAuthenticationFilter` validates live DB `isEnabled()` and `tokenVersion` per request).
- **Refresh Tokens:** Opaque 48-byte CSPRNG tokens stored only as SHA-256 hashes (`refresh_tokens.token_hash`), rotated on every `/api/v1/auth/refresh`. Replaying a revoked token triggers revocation of all active refresh tokens for that user.
- **Password Hashing:** `BCryptPasswordEncoder` (never logged, never returned in DTOs or audit logs).
- **Rate Limiting (`AuthRateLimitFilter`):** Per-IP sliding-window throttling (`AUTH_MAX_ATTEMPTS_PER_MINUTE`, default `30/min`) on `POST /api/v1/auth/login` and `POST /api/v1/auth/refresh`, returning HTTP `429` (`RATE_LIMIT_EXCEEDED`).
  - *Single-instance deployment:* In-memory `ConcurrentHashMap` counters are fast, dependency-free, and adequate for single-JVM deployments (Railway/Render single container).
  - *Multi-replica scaling design:* When scaling horizontally across multiple backend replicas behind a load balancer, replace the in-memory `ConcurrentHashMap` with a Redis-backed distributed bucket (e.g., Bucket4j + Spring Data Redis) keyed by trusted client IP (`server.forward-headers-strategy: framework`), so rate-limit state is shared across pods.
- **Authorization & IDOR Prevention:** Method-level `@PreAuthorize` (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_EMPLOYEE`) plus service-layer ownership checks (`getEmployeeById`, `getLeaveRequestById`, `cancelLeave`, `approveLeave` non-self check).
- **Security Headers & CORS:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `CORS_ALLOWED_ORIGINS` allowlist (no wildcard `*` with credentials).
- **CSRF:** Disabled intentionally while the API uses `Authorization: Bearer` headers rather than ambient session cookies.

## Frontend Controls & Token Storage Architecture
- **Dependency Remediation (Completed):** Upgraded `react-router-dom` (`6.30.6` → `7.18.7`) and `zod` (`3.25.76` → `4.6.7`, with `@hookform/resolvers@7.0.12`). `npm audit --omit=dev` reports **0 production vulnerabilities**.
- **Post-Login Redirect Sanitization:** `LoginPage` rejects external, protocol-relative (`//`), backslash (`\`), and control-character redirect targets.
- **Current JWT Storage (`sessionStorage`):** Because the backend issues Bearer JWTs in JSON rather than `HttpOnly` cookies, the React client stores `accessToken` (memory + `sessionStorage`) and `refreshToken` (`sessionStorage`, never `localStorage`, and passwords are never stored). While this avoids persistence across browser restarts, `sessionStorage` remains readable by JavaScript in the event of an XSS vulnerability; therefore strict CSP/sanitization and HTTPS are required.
- **Future `HttpOnly` Cookie Migration Design (Recommended if Strict XSS Isolation is Required):**
  1. Set `accessToken` and `refreshToken` from `AuthController` as `Set-Cookie` with `HttpOnly; Secure; SameSite=Lax` (or `SameSite=Strict` on same-origin Nginx `/api/v1` proxy).
  2. Enable Spring Security `CookieCsrfTokenRepository.withHttpOnlyFalse()` with `SpaCsrfTokenRequestHandler` so Axios automatically forwards `X-XSRF-TOKEN`.
  3. Update `JwtAuthenticationFilter` to read JWT from the `HttpOnly` cookie, and update `CORS_ALLOWED_ORIGINS` with `allowCredentials(true)` + Axios `withCredentials: true`.
  4. Clear cookies via `Max-Age=0` in `/api/v1/auth/logout`.
