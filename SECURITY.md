# Security Policy

## Supported Versions

Security updates are applied to the latest state of the `main` branch.

| Version / Branch | Supported |
|---|---|
| `main` (latest release) | Yes |
| Older commits | No |

## Reporting a Vulnerability

**Do not open public GitHub issues, pull requests, or discussions for unpatched security vulnerabilities.**

Instead, please report potential security issues privately through GitHub Security Advisories:

- https://github.com/Ayushharshit1/employee-management-system/security/advisories/new

Please include:
- A clear description of the vulnerability and affected component/endpoint.
- Minimal reproduction steps or proof-of-concept (with any personal/local secrets redacted).
- Potential impact (e.g., authentication bypass, RBAC/IDOR, injection, token leakage).

Reports are acknowledged as soon as possible and investigated privately prior to coordinated remediation and release.

## Security Architecture & Controls

For technical details on JWT validation, `token_version` revocation, SHA-256 refresh token rotation, BCrypt hashing, rate limiting, CORS/header hardening, and frontend token storage design, see [docs/SECURITY.md](docs/SECURITY.md).
