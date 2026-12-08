# Markly — Phase 7 Release Readiness Checklist

**Branch:** `ui-v3`  
**Generated:** 2026-12-08  
**Runtime Stack:** Next.js 16.4.5, React 19.3.1, Drizzle ORM (`postgres` / `better-sqlite3`), Supabase Auth (`@supabase/ssr`)

---

## 1. Release Verification Matrix

| # | Area | Status | Evidence & Implementation |
|---|---|---|---|
| 1 | **Environment validation** | **PASS** | Created `Project-1/server/env.ts` (`zod` schema validating `NODE_ENV`, `DATABASE_URL` `postgres://`/`postgresql://` prefix, `PG_POOL_MAX`, HTTP/HTTPS URLs, `ADMIN_EMAIL`, and required production runtime variables unless `NEXT_PHASE=phase-production-build` or `MARKLY_ALLOW_SQLITE_IN_PROD=1`). Wired into `server/db/client.ts` startup assertion and documented in `Project-1/.env.example`. Verified in `tests/phase7-release.test.ts` and `tests/repository-contract.test.ts`. |
| 2 | **Observability (`/api/health` & structured logs)** | **PASS** | Added `Project-1/app/api/health/route.ts` (`GET /api/health` checking active database `SELECT 1` connectivity and non-secret env diagnostics with `Cache-Control: no-store`, `200` healthy / `503` degraded). Propagated `x-request-id` in `Project-1/proxy.ts` and added `log.forRequest(req)` / `getRequestId(req)` with automatic secret/PII redaction in `Project-1/server/log.ts`. Live HTTP check returned `200 {"ok":true,"status":"ok","database":"ok",...}`. **Error budget:** Target `>= 99.9%` API availability (`<= 43m` downtime per 30 days) and `<= 0.5%` 5xx error rate across non-4xx client requests; alert when `/api/health` fails 3 consecutive probes or 5xx rate exceeds `1%` over 5 minutes. |
| 3 | **Backups, PITR & restore drill** | **PARTIAL (Local Verified; Hosted PITR Pending Infra)** | Fixed JSON backup import in `Project-1/app/api/import/route.ts` to read exported `folders` and resolve folder names cleanly into `importBatch` (`folderNamesToEnsure` + `folderName`), ensuring lossless roundtrip between `GET /api/export?format=json` and `POST /api/import`. Verified end-to-end backup & cross-user restore drill in `tests/phase7-release.test.ts`. **Supabase PITR / automated daily snapshots:** must be enabled and verified on the hosted Supabase Pro project prior to production cutover (see Open Risks). |
| 4 | **Account lifecycle (`export-my-data` & `delete-account`)** | **PASS (Code & Tests); Supabase Auth live project check pending staging** | Added `GET /api/export?format=account` exporting sanitized user profile, folders, bookmarks, smart collections, share metadata (without `passwordHash`), recycle bin, and feedback with `Cache-Control: no-store`. Added `DELETE /api/user/profile` (requiring verified session `requireUser(req)` and `{ confirmDelete: "DELETE" }`) backed by transactional `deleteUserAccount` / `pgDeleteUserAccount` across all user tables plus best-effort Supabase cleanup (`dashboard_widgets`, `presets`, `profiles`, and `admin.deleteUser(user.id)` strictly scoped to verified `user.id`). Added **Export My Data** and guarded **Delete Account** controls in `components/profile/profile-view.tsx` and `use-profile-state.ts`. Verified in `tests/phase7-release.test.ts`. |
| 5 | **Scraper & favicon SSRF / size / MIME caps** | **PASS** | Re-verified `server/scraper/ssrf.ts` (`validateHostForSSRF`), `server/scraper/fetcher.ts`, `server/scraper/icons.ts`, and `app/api/health-check/route.ts`. Hardened `downloadAndConvertIcon` with manual redirects (`MAX_ICON_REDIRECTS = 3`) + `validateHostForSSRF` on every hop, `1 MB` streaming byte limit, explicit `image/*` content-type validation, and `sharp(..., { limitInputPixels: 25_000_000 })`. Hardened `safeFetchHtml` to reject binary/non-HTML MIME types prior to body buffering (`2 MB` stream cap, `8s` timeout, `5` redirects max). Verified in `tests/phase7-release.test.ts` and `tests/scraper.test.ts`. |
| 6 | **Dependency hygiene & Dependabot** | **PASS (Prod `0` vulns; Dev caveats documented)** | `npm audit --omit=dev` reports **0 production vulnerabilities**. Full `npm audit` (including `devDependencies`) reports 8 advisories (`vitest`/`@vitest/mocker`/`tinypool`, `drizzle-kit`/`esbuild`, and `@typescript-eslint`'s `minimatch`) inside test/migration dev tooling only. Major versions are constrained via `^` (and pinned in `package.json` for `next@16.4.5`) with deterministic `package-lock.json` installs (`npm ci` in CI). Added `.github/dependabot.yml` for weekly `npm` (`/Project-1`) and `github-actions` PR updates. Verified all runtime deps (`skullet`, `jszip`, `canvas-confetti`, `sharp`, `cheerio`, `ipaddr.js`, `@observablehq/plot`, `recharts`) are actively imported. |
| 7 | **Chrome extension (`public/extension`)** | **PASS (Manifest & CSRF Code Verified; Manual browser load pending store release)** | Narrowed `public/extension/manifest.json` `host_permissions` from `<all_urls>` to `http://localhost:3000/*` plus `optional_host_permissions` (`https://*/*`, `http://*/*`), keeping only minimal justified permissions (`activeTab`, `tabs` for Stash All Tabs in Window, `storage`, `scripting`, `contextMenus`). Updated `public/extension/popup.js` to send `X-Markly-Extension: 1` and optional `Authorization: Bearer <token>` aligned with Phase 1 `validateCsrfOrigin` rules in `server/auth/csrf.ts`, verified in `tests/phase7-release.test.ts`. |
| 8 | **Final verification & isolation checks** | **PARTIAL (Local & CI checks green; Vercel Preview & Lighthouse pending deploy)** | `tsc --noEmit`: **0 errors**. ESLint: **0 errors** (8 pre-existing `no-img-element` warnings). Vitest: **17 files passed**, **238 passed \| 4 skipped** (4 Postgres contract tests require CI/live Postgres container). Next.js production build: **succeeded**. Playwright E2E (`phase6-ux-a11y`, `characterization`, `csp-phase1`, `phase4-tokens`): **11 passed (11)** including `axe-core` with `0` serious/critical violations across 12 routes. Two-user cross-tenant isolation verified across folders, bookmarks, shares, smart collections, and feedback in `tests/phase7-release.test.ts` and `tests/security-phase1.test.ts`. Legacy `tests/e2e.test.ts` (pre-existing spec asserting `text=Total Bookmarks`) was excluded as in prior phases. |

---

## 2. Verification Command Log

- `node node_modules/typescript/bin/tsc --noEmit` — **0 errors**
- `npm run lint` — **0 errors**, 8 pre-existing `@next/next/no-img-element` warnings
- `npm test` — **17 passed (17)**, **238 passed | 4 skipped** (`repository-contract.test.ts` Postgres suite skipped locally without `TEST_DATABASE_URL`)
- `npm run build` — compiled cleanly with Next.js `16.4.5` (Turbopack)
- `node scripts/count-slop.js --write-baseline` — `0` UI emojis, `0` `transition-all`, `0` TypeScript `any`, `12` `<div onClick>` (all non-button backdrops/wrappers)
- `npm audit --omit=dev` — **0 vulnerabilities**
- Playwright (`tests/phase6-ux-a11y.e2e.test.ts`, `tests/characterization.e2e.test.ts`, `tests/csp-phase1.e2e.test.ts`, `tests/phase4-tokens.e2e.test.ts`, `--workers=1`) against `next start -p 3000`: **11 passed (11)**
- Live `GET http://localhost:3000/api/health` — **HTTP 200** (`ok: true`, `database: "ok"`)

---

## 3. Open Risks & Follow-Up Owners

| Risk / Deferred Item | Reason Not Run Locally | Owner | Decision / Target Gate |
|---|---|---|---|
| **PostgreSQL contract tests (`repository-contract.test.ts`)** | No local Postgres service running (`TEST_DATABASE_URL` unset; skipped 4 tests cleanly). | Release / CI Owner | Verify green run in `.github/workflows/ci.yml` (`postgres:16-alpine` service) on push to `ui-v3`. |
| **Vercel preview Playwright smoke & Lighthouse audit (`>= 95` a11y/perf/SEO)** | No hosted Vercel preview deployment triggered in this local workspace. | Release / Infra Owner | Deploy `ui-v3` to Vercel Staging/Preview, run Lighthouse CI against `/`, `/?view=all`, and `/share/<token>`, and run Playwright smoke against preview URL before promoting to `main`. |
| **Supabase automated backups & PITR verification** | Managed Postgres backup settings reside in Supabase project dashboard (`supabase.com`). | Database / Infra Owner | Confirm daily backups + PITR enabled on production Supabase project and execute a staging restore test onto a branch/staging DB before launch. |
| **Dev-dependency `npm audit` findings (`vitest`/`esbuild`/`drizzle-kit`)** | Upstream fixes require breaking major bumps (`vitest@5.x`, `drizzle-kit@0.18` downgrade). Production runtime (`--omit=dev`) has `0` advisories. | Maintainer | Accepted for dev-only tooling; track safe non-breaking upgrades via `.github/dependabot.yml`. |
| **Legacy `tests/e2e.test.ts`** | Expects pre-workspace landing text (`text=Total Bookmarks`). | QA / Maintainer | Update or archive `tests/e2e.test.ts` after confirming `characterization.e2e.test.ts` supersedes legacy smoke assertions. |
