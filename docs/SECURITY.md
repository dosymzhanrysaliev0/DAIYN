# Security design and review

## Current controls

- Browser-only quiz and grading logic. No app API, account, authorization, database, payment endpoint or analytics endpoint exists.
- CSP restricts scripts, connections, fonts and content to self; no objects, frames or form posts. Inline style attributes are currently allowed for chart widths and progress bars. No inline script is intended.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy` and `X-Frame-Options: DENY` are set in `site/_headers`.
- HTTPS builds add HSTS in `scripts/build.mjs`; production must use HTTPS.
- Rendered question/user strings pass through `escapeHtml`. Imported progress is size-limited to 5,000,000 bytes (5 MB) and structurally bounded. Question-bank records are validated before use.
- Runtime dependencies are zero. Local question editing has no listening server and is excluded from `dist/`.
- Service worker caches only same-origin static app resources and visited question JSON; it ignores writes and admin paths.
- Question reports are kept on-device. The app prepares a bounded, identity-free report for the student's clipboard; there is no external form endpoint or automatic delivery.
- The public build writes only approved banks. Raw source banks are excluded at the copy step, so an interrupted public build cannot expose them through a running preview. The artifact check verifies question eligibility and the configured security headers. Preview builds use noindex and the local server listens on loopback.

## Threat review

| Threat | Status | Reason/control |
| --- | --- | --- |
| XSS | PARTIAL | Escaped template values and CSP; still needs independent browser review and payload tests. |
| Malicious progress import | PARTIAL | 5 MB cap and shape filtering; more fuzzing needed. Exported test content remains user data. |
| CSRF | NOT APPLICABLE | No state-changing server endpoints or cookies. |
| SQL injection | NOT APPLICABLE | No SQL/database access. |
| IDOR / account takeover | NOT APPLICABLE | No accounts, sessions, private server records or object API. |
| Supply-chain compromise | PARTIAL | No runtime package dependencies; Node toolchain itself and hosting remain external. No automated dependency audit is configured. |
| DDoS / API abuse | N/A | Local build has no runtime API. Hosting protections depend on the chosen host. |
| Question theft/copying | NOT PREVENTABLE | Publicly served JSON is public content; publish only material with documented reuse rights. |
| Local device access | PARTIAL | Browser profile privacy depends on device access; this app has no separate user lock. |

## Before production

Run independent CSP/XSS/import review, test with keyboard and assistive technology, verify `_headers` response on the selected host, confirm data licenses, review Cloudflare processing and Kazakhstan privacy obligations, and assess dependency/build provenance. Do not state the platform is certified or fully OWASP compliant.
