## Summary

Describe the change, motivation, and affected module(s).

## Checklist

- [ ] Added or updated relevant tests (unit, integration, frontend, or Playwright E2E)
- [ ] Ran backend verification (`mvn -B clean verify`)
- [ ] Ran frontend checks (`cd frontend && npm ci && npm test && npm run build && npm audit --omit=dev`)
- [ ] Confirmed no `.env`, `frontend/.env`, passwords, JWT secrets, or tokens are included
- [ ] Added a new versioned Flyway migration (`V<N>__description.sql`) if schema changes were needed (never edited applied migrations)
- [ ] Updated documentation in `README.md` or `docs/` if behavior or configuration changed
