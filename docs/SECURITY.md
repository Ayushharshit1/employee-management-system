# Security Architecture & Audit Summary

## Backend Controls
- **Authentication:** Stateless HMAC-SHA256 JWT access tokens (`JwtService` enforces `>= 32` byte secret via `JWT_SECRET`).
- **Immediate Revocation:** Each user stores `token_version` (`tv` claim). Logging out or deactivating a user increments `token_version` and revokes refresh tokens in MySQL (`JwtAuthenticationFilter` validates live DB `isEnabled()` and `tokenVersion` per request).
- **Refresh Tokens:** Opaque 48-byte CSPRNG tokens stored only as SHA-256 hashes (`refresh_tokens.token_hash`), rotated on every `/api/v1/auth/refresh`. Replaying a revoked token triggers revocation of all active refresh tokens for that user.
- **Password Hashing:** `BCryptPasswordEncoder` (never logged, never returned in DTOs or audit logs).
- **Rate Limiting:** `AuthRateLimitFilter` enforces per-IP sliding-window limits (`AUTH_MAX_ATTEMPTS_PER_MINUTE`, default `30/min`) on `POST /api/v1/auth/login` and `POST /api/v1/auth/refresh`, returning HTTP `429` (`RATE_LIMIT_EXCEEDED`).
- **Authorization & IDOR Prevention:** Method-level `@PreAuthorize` (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_EMPLOYEE`) plus service-layer ownership checks (`getEmployeeById`, `getLeaveRequestById`, `cancelLeave`, `approveLeave` non-self check).
- **Security Headers & CORS:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `CORS_ALLOWED_ORIGINS` allowlist (no wildcard `*` with credentials).
- **CSRF:** Disabled intentionally because the API uses `Authorization: Bearer` headers rather than ambient session cookies.

## Frontend Controls & Known Trade-Offs
- **Token Storage:** Because the backend issues Bearer JWTs in JSON rather than `HttpOnly` cookies, the React client stores `accessToken` and `refreshToken` in `sessionStorage` (never `localStorage`, and passwords are never stored). Future hardening can move refresh tokens to `HttpOnly; Secure; SameSite=Strict` cookies.
- **Post-Login Redirect Sanitization:** `LoginPage` rejects external, protocol-relative (`//`), backslash (`\`), and control-character redirect targets.
- **Dependency Advisories:** `npm audit --omit=dev` flags `react-router` (v6.x open-redirect/SSR advisories; SSR is not used and redirects are sanitized) and `zod` (v3.x collection memory advisory; mitigated by server-side Jakarta Validation). Both fixes require semver-major upgrades (`react-router-dom@7`, `zod@4`).
