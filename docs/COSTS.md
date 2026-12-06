# Cost and quota plan

## Current local MVP

- Runtime libraries: none. The Node scripts use built-in modules; the browser app uses platform APIs.
- Required app server, database, accounts, external question API, fonts, analytics, payment processing and email: none.
- A local build and local preview make no hosting request and do not incur a service charge.
- No card, paid account or automatic upgrade is part of this implementation.

## Optional Cloudflare Pages Free target

Static Pages asset requests are free and unlimited under the documented plan. Current Pages limits checked 2026-12-06: 500 builds/month, one concurrent Free build, 20-minute build timeout, 20,000 files per site, 25 MiB maximum asset size and 100 projects per account. See [Pages limits](https://developers.cloudflare.com/pages/platform/limits/).

Static serving uses the Pages CDN; Pages automatically handles gzip/Brotli compression, ETags and cache behavior. See [Pages serving configuration](https://developers.cloudflare.com/pages/configuration/serving-pages/). The generated MVP has no Functions, so it does not consume Workers invocation quotas. If Pages Functions are added later, their usage counts against Workers quotas; the current documented Free Workers allowance is 100,000 requests/day and 10 ms CPU per request. See [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

Cloudflare describes automatic DDoS protection across plans. It is useful mitigation, not a promise that every attack or availability issue is prevented: [DDoS protection](https://developers.cloudflare.com/ddos-protection/). Free WAF has five custom rules; the documented Free rate-limit allowance is one rule with limited fields and short windows. We do not configure a rule for this static-only MVP because there is no app API to rate limit. See [WAF custom rules](https://developers.cloudflare.com/waf/custom-rules/) and [rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/).

## Limits and cost controls

- No worker/function, server database, build plugin or paid API is configured.
- Keep content assets below 25 MiB and total published files below 20,000; current bank is far smaller.
- A future account or sync feature could introduce ongoing database or Function costs and requires a new cost review.
- Cloudflare plan details can change; recheck official limits immediately before any deployment.
- No deployment has been performed.
- `.github/workflows/quality.yml` is a free-tier-friendly quality-check scaffold with no deploy step. No Git remote is configured, so it has not run on GitHub and currently consumes no CI minutes. Check the account's current private-repository Actions quota before connecting it; no GitHub service has been activated from this workspace.
