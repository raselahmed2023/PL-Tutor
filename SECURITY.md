# Security Policy

## Supported Scope

Security reports apply to the active `main` branch of `PL-Tutor` across:
- Authentication & session cookies (`Better Auth`, OAuth flows, open-redirect protections)
- Course workspace, quiz snapshot hiding (`correctIndex` / answer leakage), and progression gates
- Admin API authorization (`/api/admin/*`) and blog moderation endpoints
- Client-side BYOK AI key handling (never logged or persisted server-side)
- External URL sanitization (reading resources, submitted assignment links, Drive/RSS ingestion)

## Reporting a Vulnerability

Please **do not** disclose security vulnerabilities publicly in GitHub Issues or Pull Requests.

Instead:
1. Open a **Private Vulnerability Report** via the repository's **Security -> Advisories** tab on GitHub (`https://github.com/raselahmed2023/PL-Tutor/security/advisories/new`).
2. Include steps to reproduce, affected routes/files, potential impact, and any suggested remediation.

We aim to acknowledge reports within **48 hours** and provide an assessment or fix timeline within **7 days**.
