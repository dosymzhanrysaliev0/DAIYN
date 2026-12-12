# Deployment guide (not performed)

The site is a static Pages candidate; this guide does not authorize publishing. The user must make a separate explicit request before any production upload, domain, Git push connected to deployment, or third-party account setup.

## Build locally

```sh
npm ci
npm test
npm run lint
npm run validate
SITE_URL=https://your-domain.example npm run build
```

Review `dist/`, confirm the domain is correct and owned, verify all question licenses, check required legal/privacy text, and confirm no local admin or progress export appears in the output. In Cloudflare Pages, use the `dist/` output directory. Build command can be `npm run build` if the environment has Node and `SITE_URL` is configured; for a direct-upload flow, upload the already-built `dist/` folder. See [Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) and [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/).

Cloudflare notes: direct-upload projects cannot later be converted to Git integration; moving to Git requires a new Pages project. Choose the integration based on the future workflow. Git-connected builds can publish automatically on push, so do not connect a repository until its privacy and branch behavior are understood.

## Local release rehearsal · 2026-12-12

- `SITE_URL=https://daiyn.example npm run build` produced 37 files. The largest file was 136,294 bytes. A separate run of `npm run check:build` verified 18 canonical pages, sitemap, structured data and approved-only question output.
- Cloudflare Pages documents a Free plan with 20,000 files per site and a 25 MiB per-asset limit. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- Build a fresh public `dist/` with the authorized HTTPS origin just before release. Development material is written to `dist-dev/`; Private Preview uses `dist-preview/`. Run `npm run check:build` before release. Use `npm run check:build -- --previews` after building all three to confirm their isolation.
- At the current approval count of zero, public practice and full exam controls are unavailable. The release decision still requires content approval and reuse-rights review. This rehearsal used local files and a reserved example hostname.

## Security and release checks

- Serve only over HTTPS; the production build adds HSTS for `SITE_URL` beginning with `https://`.
- Verify CSP, nosniff, referrer, permissions and frame headers from the deployed response.
- Check 404, mobile navigation, offline reload after the shell has been cached, question JSON lazy-load, IndexedDB resume, export/import, and clear flow.
- Confirm Cloudflare processing and Kazakhstan personal-data obligations with qualified review; app-side no-account design is not a legal guarantee.
- Pages Functions are absent. Do not add a Function without a cost and security review.
- Verify route, sitemap, canonical host, noindex strategy and production content.
- Record release/version and rollback source snapshot.

## Rollback

Keep the previous static artifact and source backup. Restore by redeploying the previously approved artifact through the chosen host's rollback process. Do not rely on browser cache as a rollback plan.
