# Security design and review

## Current controls

- Browser-only quiz and grading logic. No app API, account, authorization, database, payment endpoint or analytics endpoint exists.
- CSP restricts scripts, connections, fonts and content to self; no objects, frames or form posts. Inline style attributes are currently allowed for chart widths and progress bars. No inline script is intended.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy` and `X-Frame-Options: DENY` are set in `site/_headers`.
- HTTPS builds add HSTS in `scripts/build.mjs`; production must use HTTPS.
- Rendered question/user strings pass through `escapeHtml`. Imported progress is size-limited to 5,000,000 bytes (5 MB) and structurally bounded. Question-bank records are validated before use.
- Runtime dependencies are zero. Local question editing has no listening server and is excluded from `dist/`.
- Service worker caches only same-origin static app resources and visited question JSON; it ignores writes and admin paths.
- Question reports are kept on-device. The app prepares a bounded, identity-free report for manual copying or download. The local admin workspace can read the file and retains only the question ID, version, category, and resolution flag in its backup. Free-text notes are visible in the current admin session. There is no external form endpoint or automatic delivery.
- The public build writes only approved banks. Raw source banks are excluded at the copy step. The artifact check verifies question eligibility and the configured protection headers. Local previews listen on loopback and serve the global protection headers from their built `_headers` file. The HTTPS artifact carries HSTS, which is verified separately because local preview uses HTTP.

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

## 2026-12-13 · Жергілікті дәлел

- Private Preview жауабындағы CSP, iframe-ға тыйым, nosniff және noindex тақырыптары нақты HTTP сұрауымен тексерілді.
- Оқшау Chrome профилінде оқу көшірмесі қалпына келді, қайталап импорттағанда нәтиже көбеймеді және 5 МБ-тан артық файл қабылданбады. Оқу, жүктеп алу және импорт сценарийінде сыртқы HTTP сұрауы байқалған жоқ.
- Қолданба жинағында орындау кезіндегі npm тәуелділіктері жоқ. Mac-тағы күнделікті Node.js 24.15.0. Жергілікті релиз репетициясына ресми 24.24.0 архиві уақытша жүктеліп, SHA-256 сомасы тексерілді. [Node.js қауіпсіздік шығарылымы](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)

## Before production

Run independent CSP/XSS/import review, test with keyboard and assistive technology, verify `_headers` response on the selected host, confirm data licenses, review Cloudflare processing and Kazakhstan privacy obligations, and assess dependency/build provenance. Do not state the platform is certified or fully OWASP compliant.
