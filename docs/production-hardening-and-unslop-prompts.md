# Markly (checkpoint3) — Production Hardening & Un-Slop: Phased Antigravity Prompts

> [!NOTE]
> **Context vs. Previous Prompt Cycles (`checkpoint3` Baseline)**  
> This document extends Markly's prompt roadmap following the **UI v2 Visual Modernization**, **Markly Visual Builder T1–T4 Redesign**, and **Complete shadcn/ui + Base UI (`base-nova`) Adoption** on branch `checkpoint3` (`2188e98`).  
> - Compared to pre-`checkpoint3` audits: `@base-ui/react@1.9.0` (`components.json`), all core shadcn Base UI primitives (`components/ui/`), shared `<PageHeader>`/`<PageToolbar>` composition (`components/ui/page-layout.tsx`), and `<ContextMenu>`/`<DropdownMenu>`/`<Popover>`/`<AlertDialog>`/`<CommandDialog>` migrations are complete, SSR/client hydration mismatches are resolved, and **`12` Vitest files (`194` unit/integration tests)** pass alongside `npx tsc --noEmit`, `npm run lint` (`0` errors), and `npm run build`.  
> - See also: [Design System & UI Direction](design-system-guide.md), [Repository Cleanup Report](REPOSITORY-CLEANUP-REPORT.md), and [UI v2 Autonomous Progress](archive/ui-v2-autonomous-progress.md).

How to use: run the phases in order, one per Antigravity session/branch. Paste the **Global Rules** block at the top of every phase prompt. Merge each phase only after its "Done when" checks pass. Phases 4–6 (UI) are independent of 1–3 (backend) if you would rather do UI first.

---

## What the audit found (so you can sanity-check the prompts)

Static review of `Project-1/` on `checkpoint3` (~74k lines TS/TSX, Next 16.4.5, React 19.3, Tailwind v4, `@base-ui/react`, Drizzle + better-sqlite3, Supabase).

**Backend / architecture**
1. **Production data layer.** SQLite is the primary store (`server/db/client.ts`), and on Vercel it lives in `os.tmpdir()`, which is ephemeral and per-instance. Supabase is a sync target. `ensureUserSynced` hydrates SQLite on cold start, and writes mirror out fire-and-forget (`.catch(() => {})`). Two lambda instances can diverge, and a failed sync write is silently lost.
2. **RLS is bypassed.** `SupabaseManager.getClient()` creates the client with `serviceRoleKey || anonKey`, so server queries ignore the RLS policies in `supabase/migrations`. Ownership safety rests entirely on every query remembering `user_id`.
3. **Share-link password** (`app/api/shares/[token]/route.ts`): "hash" is `base64(password)`, sent in the query string, compared with `!==`, with no rate limit on a public route.
4. **Rate limiting is an in-memory `Map`** (`server/scraper/ratelimit.ts`). It does nothing across serverless instances.
5. **CSP** still allows `'unsafe-inline'` and `'unsafe-eval'` for scripts. A stricter report-only policy already exists in `next.config.ts`.
6. **`NEXT_PUBLIC_ADMIN_EMAIL`** is inlined into the client bundle and used in 4 components for admin checks. It leaks the admin email, and client-side admin detection is only cosmetic.
7. **No pagination.** `GET /api/bookmarks` returns everything and also runs a sync check on every call. `bookmark-table.tsx` (2.9k lines) does not use `@tanstack/react-virtual`, although it is installed.
8. **React Query is installed and provided but has 0 `useQuery`/`useMutation` usages.** `markly-workspace.tsx` has 22 raw `fetch(` calls and about 37 `useState`s. There is no caching, dedupe or optimistic updates.
9. **Type and log hygiene.** Hundreds of `any` (`workspace-home` 51, `folder-visual-analytics` 33, `repository.ts` 31, `visuals-page-view` 30). Nearly 200 `console.*` calls in app code.
10. **Pre-prod gaps.** No `.github/` CI (addressed in Phase 0). `tests/e2e.test.ts` is 51 lines (extended in Phase 0). `194` unit tests pass across `12` test files at `checkpoint3` baseline.
11. **`AGENTS.md` was stale** (describing `app/(auth)`, `dashboard/`, `settings/`, `components/bookmarks/`, and Radix UI rather than the single-route workspace and `@base-ui/react` — corrected in Phase 0).

**UI / slop** (tracked via `scripts/count-slop.js` + `docs/baseline-metrics.json`)
- Emoji in UI/data (`📁` default icon in DB schema and `api/folders`, `folder-icon-renderer`, share page, workspace)
- Arbitrary `[Npx]` values (notably in `dashboard-widget-box.tsx`)
- `uppercase`, `animate-pulse/ping/bounce`, `transition-all` (`switch`, `tabs`, `toggle`), gradient hits
- Hardcoded hex colors in components/app (`bg-[#…]` in `knowledge-graph.tsx`)
- Ad-hoc z-index values (44, 45, 50, 120, 130, 150) with no scale
- Limited `prefers-reduced-motion` coverage and `<div onClick>` keyboard/a11y gaps
- `count-slop.js` originally ignored treemap/heatmap/sunburst/network-graph/domain-distribution files (fixed in Phase 0 so baseline is honest)
- Multiple chart stacks (`recharts`, `@observablehq/plot`, `echarts`/`echarts-for-react`, `react-force-graph-2d`, `graphology*` — verify dynamic imports before removing)
- Two icon libraries (`iconoir-react` vs `lucide-react`)
- Oversized files: `bookmark-table.tsx`, `repository.ts`, `universal-visual-builder-modal.tsx`, `workspace-home.tsx`, `dashboard-widget-box.tsx`, `markly-workspace.tsx`

**Protected "universal" elements** (do not regress): `ModalFormatControls` (horizontal/vertical toggle + reset-to-default), per-modal popup resize logic, `universal-folder-select`, `universal-icon-picker`, `universal-color-picker`, `universal-preset-hub`, `universal-visual-builder-modal`, `confirm-delete-modal`, `global-paste-listener`, `command-palette`.

---

## GLOBAL RULES (paste at the top of every phase)

```text
You are working in Sasivan/Markly, branch checkpoint3 (app in Project-1/). Rules for this session:

1. Read Project-1/AGENTS.md and docs/design-system-guide.md first. If AGENTS.md conflicts with the real repo layout, trust the repo and tell me.
2. PROTECTED BEHAVIOR (must not change): popup/modal resize and the ModalFormatControls horizontal/vertical toggle + "reset to defaults" behavior (including any persisted sizes), the universal-* components (folder-select, icon-picker, color-picker, preset-hub, visual-builder-modal), confirm-delete-modal, command palette, global paste listener, drag-and-drop in sidebar/table/board, and every existing API contract (paths, request/response shapes) unless the phase explicitly says otherwise.
3. Before touching a protected area, write or extend a characterization test (Vitest or Playwright) that locks current behavior, then refactor.
4. Security invariants in AGENTS.md apply to every route: identity only from supabase.auth.getUser(), ownership filter on every id-based query, zod validation, generic error messages, tests for 401 and cross-user access.
5. Work in small commits on a branch named phase-N-<topic>. After each logical step run: npx tsc --noEmit, npm run lint, npm test. Run npm run build at the end.
6. No new dependencies unless the phase says so; prefer removing code. Do not mass-reformat files you are not changing.
7. Do not invent features. If something is ambiguous or needs an exception, stop and ask.
8. Finish with a short report: what changed, files touched, tests added, commands run with results, anything left undone and why.
```

---

## PHASE 0 — Ground truth: docs, baseline, CI

**Goal:** make the agent's context correct and give every later phase a safety net.

```text
PHASE 0: Foundations.

Tasks
1. Rewrite Project-1/AGENTS.md so it matches reality: single-route workspace (app/page.tsx + components/markly-workspace.tsx, view switching by state), real component folders (components/ui, modals, sidebar, table, home, viz, graph, presets, etc.), @base-ui/react (not Radix), Drizzle + better-sqlite3 locally, the actual API route list, the "universal-*" components and ModalFormatControls as protected shared primitives. Keep the security rules section verbatim.
2. Add a "Protected behavior" section to AGENTS.md listing the items from Global Rule 2.
3. Add .github/workflows/ci.yml: on push/PR run npm ci, tsc --noEmit, lint, vitest, next build (cd Project-1). Cache npm. Use dummy env values from .env.example for build.
4. Extend scripts/count-slop.js: remove the IGNORED entries for treemap/heatmap/sunburst/network-graph/domain-distribution (so the baseline is honest), add counters for hardcoded hex colors in className and style props, `any` usage, console.* in app code, z-[N] arbitrary z-index, and <div onClick>. Output JSON as well as text. Save the current numbers to docs/baseline-metrics.json.
5. Add Playwright smoke tests (tests/e2e) that run against a seeded local DB: sign in as guest, add a bookmark, create a nested folder, open a modal, resize it, toggle horizontal/vertical, hit reset, confirm size and format return to defaults, close and reopen (check persistence behavior matches today), delete with confirm modal. These are characterization tests: they must pass on the CURRENT code before any other phase.

Done when
- CI is green on the branch.
- docs/baseline-metrics.json exists.
- The resize/format e2e test passes against unmodified UI code.
```

---

## PHASE 1 — Security & auth hardening

**Goal:** close the real gaps before production traffic.

```text
PHASE 1: Security hardening. No UI changes.

Tasks
1. Share links (app/api/shares/** and app/share/[folderId]):
   - Replace base64 "passwordHash" with a real password hash (Node crypto scrypt with per-share salt, or argon2 if already acceptable). Store algo+salt+hash. Verify with timingSafeEqual.
   - Accept the password via POST body (or an Authorization-style header), never the query string. Keep the existing GET shape working for non-password shares.
   - Add rate limiting per token+IP on the public share endpoint (see task 3).
   - Verify share tokens have >=128 bits of entropy; regenerate the generator if not.
   - Migration: existing base64 hashes must still verify once, then be upgraded in place on successful unlock.
2. Remove NEXT_PUBLIC_ADMIN_EMAIL from next.config.ts env and from app-header, feedback-view, sidebar and app/page.tsx. Return an `isAdmin` boolean from the server (workspace bootstrap / profile route, computed by server/auth/admin.ts) and have the client use that flag only for showing/hiding UI. Every admin API must still re-check server-side.
3. Replace the in-memory rate limiter (server/scraper/ratelimit.ts) with a store that works on serverless. Preferred: a Postgres/Supabase table with an atomic upsert-increment (no new dependency). Keep the checkRateLimit signature so callers do not change; fall back to the in-memory implementation only when no DB is configured (local dev). Apply limits to: login, check-username, share unlock, scrape, ai/suggest, ai-summary, import, stash-tabs.
4. CSP: move to nonce-based script-src using proxy.ts (generate a nonce per request, pass via request header, read in app/layout.tsx and apply to inline scripts). Drop 'unsafe-eval' and 'unsafe-inline' for scripts. Keep style-src 'unsafe-inline' if needed. Ship first as Report-Only (already present), fix violations in the browser console, then switch to enforced. Document anything that still needs an exception.
5. CSRF: keep validateCsrfOrigin, but on state-changing routes called from a browser, require Origin or Sec-Fetch-Site to be present (non-browser clients and the Chrome extension can use an explicit allowlist or a bearer path). Add tests.
6. Replace `as any` in server/auth/* with proper types. Add a tiny central logger (server/log.ts) that redacts emails/tokens/keys and use it in server/ and app/api instead of raw console.*.
7. Audit every route in app/api for: auth check, zod validation, ownership filter, generic error messages. Produce docs/security-audit.md as a table (route x checks) and fix any gaps. Add 401 and cross-user tests for any route missing them.
8. Confirm the Gemini API key flow stays browser-only and is never logged server-side; add a test that the key is not present in logs/responses.

Done when
- New tests cover: scrypt verify + legacy upgrade, rate-limit across two simulated instances, 401 + cross-user for each route.
- grep for NEXT_PUBLIC_ADMIN_EMAIL returns nothing.
- CSP enforced policy has no 'unsafe-eval'; app loads with zero CSP errors in Playwright console capture.
```

---

## PHASE 2 — Make Postgres the source of truth in production

**Goal:** stop using ephemeral SQLite as a production database. This is the largest and riskiest phase, so do it behind an interface.

```text
PHASE 2: Production data layer.

Problem: on Vercel, SQLite lives in /tmp (per-instance, ephemeral), Supabase is only a sync target (ensureUserSynced + fire-and-forget syncFolder/syncBookmark), and SupabaseManager.getClient() uses the service-role key so RLS is bypassed.

Target: in production (DATABASE_URL set), all reads/writes go to Postgres (Supabase) directly. SQLite stays for local dev/tests only. No sync layer in the production path.

Tasks
1. Introduce a repository interface (server/db/types.ts) that captures every public BookmarkRepository method actually used by app/api and lib. Move the current SQLite implementation behind it unchanged (SqliteRepository) and keep behavior identical. Characterization tests first (tests/ already has folder-copy, import-export, home-widgets, presets, etc.; extend where thin).
2. Implement PostgresRepository using Drizzle + the existing `postgres` dependency. Mirror schema.ts in a Postgres schema; create SQL migrations under supabase/migrations (010_*). Keep user_id on every table and make sure RLS policies exist for every table, including the later ones (shares, smart_collections, presets, dashboard_widgets, feedback).
3. Run the same test suite against both implementations (parametrize Vitest; Postgres via a local container or pglite if available without new deps, otherwise gated behind an env flag in CI).
4. Select implementation at startup by env: DATABASE_URL => Postgres, else SQLite. Remove ensureUserSynced from the production request path (bookmarks, folders, bootstrap routes) and delete the fire-and-forget syncs. Keep a one-off script scripts/migrate-sqlite-to-postgres.ts for existing data (idempotent, dry-run flag).
5. Do not use the service-role key for user requests. For user-scoped reads/writes either (a) connect with a role subject to RLS and set the JWT claims per request, or (b) keep a direct DB connection but enforce user_id filters in the repository and add tests proving cross-user isolation. State which you chose and why. Service-role access is allowed only in explicitly named admin/maintenance helpers.
6. Add indexes for: bookmarks(user_id, created_at), bookmarks(user_id, domain), tags(user_id, name), recycle_bin(user_id, deleted_at), shares(token). Add full-text search index usage (003_full_text_search.sql exists) for `search`.
7. Transactions: bulk move/delete/copy/import and folder copy must be atomic.
8. Remove the "in-memory SQLite fallback" and `sqlite = {} as any` branches from production code paths; fail loudly at startup if production has no DATABASE_URL.

Done when
- Same test suite passes on SQLite and Postgres.
- Killing/redeploying a serverless instance loses no data (add a test that writes via one repository instance and reads via a fresh one).
- grep for ensureUserSynced / syncFolder / syncBookmark shows no usage in app/api.
- A short docs/data-layer.md explains env vars, migration, and rollback.
```

---

## PHASE 3 — API performance & data fetching

**Goal:** fast on large libraries; use the React Query setup you already ship.

```text
PHASE 3: API + client data layer.

Tasks
1. Pagination: add cursor pagination to GET /api/bookmarks (limit default 50, max 200, cursor = (sort key, id)); keep the old unpaginated response behind an explicit `all=true` for internal views that truly need everything (graph, insights, export). Return total count separately and cheaply.
2. Move aggregate work server-side: /api/stats and domain/insights should aggregate in SQL, not by loading all bookmarks.
3. Create lib/api/ with typed fetchers (zod-parsed responses) and lib/queries/ with React Query hooks: useBookmarks, useFolders, useStats, useSmartCollections, useRecycleBin, useShares, useHomeWidgets, etc. Query keys centralised. Mutations use optimistic updates with rollback + toast on failure and invalidate narrowly.
4. Replace raw fetch( calls in components/markly-workspace.tsx (22), bookmark-table.tsx, sidebar.tsx, recycle-bin-view.tsx, profile-view.tsx, site-preview-modal.tsx with these hooks. Do not change what the UI shows or how modals open/resize.
5. bookmark-table.tsx: virtualize rows with @tanstack/react-virtual (already a dependency) and drive it from the paginated query (infinite query). Keep sorting, selection, bulk actions, column resize, drag and drop and keyboard behavior identical; add tests for selection across pages.
6. Debounce search input and use AbortController so stale responses never overwrite newer ones.
7. Add ETag/Cache-Control (private, no-store where needed) and make sure no user data is cacheable by a shared cache. Public share pages: short s-maxage only when not password-protected.
8. Add server timing logs (via the logger from Phase 1) for the 5 slowest routes and note p50/p95 before vs after in docs/perf.md using the seeded rich hierarchy (npm run db:seed-rich) plus a 5,000-bookmark generated dataset.

Done when
- 5,000 bookmarks: table scroll stays smooth, first page loads quickly, and the initial payload is small (report numbers).
- No component calls fetch( directly for app data (grep).
- Existing tests plus new hook/mutation tests pass.
```

---

## PHASE 4 — UI un-slop: tokens, typography, motion, color

**Goal:** a consistent, quiet visual system. No behavior changes.

```text
PHASE 4: Visual system cleanup. Follow docs/design-system-guide.md (graphite/warm stone, hairline borders, flat surfaces, mono only for stamps/counts/timestamps).

Tasks
1. Z-index scale: define tokens in globals.css (--z-sticky, --z-sidebar, --z-overlay, --z-modal, --z-popover, --z-toast, --z-tooltip) and replace every arbitrary z-[N] / z-N in components. Popovers inside modals must still layer correctly (test the icon/color pickers inside a resized modal).
2. Colors: audit the hardcoded hex literals. Allowed: user-chosen folder/tag palettes and chart series (move those into lib/theme/palettes.ts as named constants with light/dark variants). Everything else (borders, surfaces, text, status colors) must use semantic tokens. Fix knowledge-graph.tsx bg-[#...] with tokens/CSS variables read at runtime so it follows the theme.
3. Remove remaining slop from the count-slop report: emoji in UI labels/data (replace default folder icon '📁' with a Lucide icon key, keep a migration that maps legacy emoji icons so existing folders render the same), uppercase tracking on nav/section labels, animate-pulse/ping/bounce on static elements, transition-all in switch/tabs/toggle (use transition-colors/transform), gradient washes (keep the skeleton shimmer only).
4. Arbitrary sizes: replace [13px]-style values with the type scale tokens (text-2xs/xs/sm/base) and spacing scale; hotspots: dashboard-widget-box.tsx, switch.tsx, workspace-home.tsx, intelligence-systems-studio-box.tsx.
5. Icons: standardize on lucide-react with one strokeWidth constant (1.85); replace the single iconoir-react usage and remove the dependency if nothing else uses it.
6. Motion: one set of duration/easing tokens (already in globals.css); add a global prefers-reduced-motion block that disables non-essential transitions/animations; ensure modal open/close, drawers and toasts respect it.
7. Dark/light parity: screenshot every view and modal in both themes at 1280 and 390 widths (Playwright), fix contrast problems (WCAG AA for text and focus rings) and any surface that does not use the token scale.
8. Re-run count-slop and update docs/baseline-metrics.json; targets: emoji 0, transition-all 0, animate-pulse/ping/bounce 0 (loading skeletons excepted), arbitrary px < 10 (documented exceptions only), hardcoded hex outside palettes 0.

Done when
- Metrics targets met; e2e resize/format tests from Phase 0 still pass; visual diff screenshots attached to the report.
```

---

## PHASE 5 — Component consolidation (without touching behavior)

**Goal:** shrink the giant files and de-duplicate the manually built universal pieces.

```text
PHASE 5: Structural refactor. Highest regression risk in the UI, so characterization tests first.

Tasks
1. Resizable modal: the resize + horizontal/vertical format + reset logic is implemented per modal (about 18 consumers of ModalFormatControls, about 20 files mention resize). Extract it into ONE hook + wrapper, e.g. components/ui/resizable-dialog.tsx with useResizableModal({ id, defaultSize, minSize, formats }). It must reproduce today's behavior exactly: drag limits, viewport clamping, format toggle, "reset appears only when changed", persistence rules (including localStorage keys, so existing users keep their saved sizes), mobile behavior (drawer/full-screen), keyboard accessibility. Migrate modals one at a time, running the e2e resize tests after each. Do not change visuals in this phase.
2. Split oversized files by responsibility, keeping public exports stable:
   - bookmark-table.tsx (2.9k): columns, toolbar, row, cell renderers, selection hook, bulk bar, drag hooks.
   - markly-workspace.tsx (2.1k): view router, data hooks (from Phase 3), modal host (a single place that owns which modal is open).
   - workspace-home.tsx, dashboard-widget-box.tsx, universal-visual-builder-modal.tsx (state => useReducer + a small zod-typed state model), visuals-page-view.tsx, server/db/repository.ts (split by domain: folders, bookmarks, tags, shares, presets, recycle-bin, widgets).
   Target: no file over ~600 lines except generated/seed files.
3. Charts: pick one primary stack for standard charts (Recharts, already the most used) and keep Observable Plot only where it does something Recharts cannot. Check whether echarts, echarts-for-react, react-force-graph-2d, graphology and graphology-layout-forceatlas2 are actually imported anywhere (including dynamic import() and next/dynamic). Remove the ones that are truly unused and report evidence.
4. Types: eliminate `any` in the files listed above; add zod-inferred types for API payloads and share them between server and client (lib/schemas). Turn on `noImplicitAny` violations as errors if not already, and add an ESLint rule (no-explicit-any as error) with a short allowlist file for remaining exceptions.
5. localStorage: centralize the 340 localStorage calls behind lib/storage.ts (typed keys, JSON parse safety, SSR guard, versioned keys with migration). Preserve all existing key names.
6. Replace remaining console.* in components with the logger or remove.

Done when
- All pre-existing tests + Phase 0 e2e pass after each module migration.
- File-size and `any` counts reported against baseline.
- Resize behavior verified manually and by test in every migrated modal (list them in the report).
```

---

## PHASE 6 — UX states, accessibility, responsiveness, routing

**Goal:** it feels finished: nothing blank, nothing broken on mobile, everything keyboard-reachable.

```text
PHASE 6: Polish and accessibility.

Tasks
1. States: every data view (table, home widgets, visuals, graph, insights, sessions, recycle bin, shared view, search results) must have designed loading (Skeleton), empty (EmptyState with one clear action), and error (ErrorState with retry) states. Add route-level error.tsx and not-found.tsx, and a global error boundary around heavy visualizations so one failing chart cannot blank the workspace.
2. Accessibility: replace the <div onClick> instances with buttons/links or add role, tabIndex and key handlers; every icon-only button has an aria-label; visible focus rings from the --ring token; focus trap and focus restore in every modal (including resized/format-toggled ones); aria-live for toasts; labelled form controls; table headers/ARIA for sorting and selection; chart alternatives (data table toggle or aria-description). Run axe via Playwright on all main views and fix serious/critical findings.
3. Responsive: verify 320, 360, 390, 768, 1024, 1280 for every view and modal. Modals become full-height sheets/drawers on small screens without breaking the resize/format controls on desktop.
4. Routing: the workspace switches views by state, so refresh, back/forward and sharing a link lose context. Reflect the active view, selected folder, search query and open bookmark in the URL (searchParams or parallel routes) without a full rewrite: back/forward must work and a refreshed or shared URL must restore the same view. Keep folder routing and share pages working.
5. Keyboard: document and verify shortcuts in keyboard-shortcuts-modal; command palette reachable everywhere; Escape closes the top-most layer only.
6. Content polish: consistent microcopy (sentence case, no exclamation marks, no emoji), consistent date/number formatting, toasts that say what happened and offer Undo for delete/move.
7. SEO/PWA basics for the public pages: metadata, OG image for share pages, robots rules (share pages noindex unless made public intentionally), manifest/icons verified, service worker (public/sw.js) does not cache authenticated API responses.

Done when
- axe: 0 serious/critical issues on main views; Lighthouse accessibility >= 95 on home, table, share page.
- Back/forward and deep links verified by Playwright.
```

---

## PHASE 7 — Release readiness

```text
PHASE 7: Pre-production checklist. Mostly verification; make small fixes only.

Tasks
1. Environment: validate env at startup with zod (server/env.ts): required vars per environment, clear failure messages. Remove unused vars. Update .env.example and docs.
2. Observability: add Sentry (or equivalent already agreed) or structured logs with request IDs; a /api/health endpoint (db reachable, no secrets); error budget notes.
3. Backups and data safety: document Supabase backups/PITR, test the export route restores correctly via import, add a restore drill note.
4. Account lifecycle: delete-account and export-my-data flows work end to end and clean up shares, recycle bin and files.
5. Scraper safety: re-verify SSRF guard on every hop (scrape, health-check, preview, favicon fetcher), response size and time limits, content-type checks, image handling via sharp with size caps.
6. Dependency hygiene: npm audit, remove unused packages (with evidence from Phase 5), pin major versions, enable Dependabot.
7. Chrome extension (public/extension): confirm manifest permissions are minimal, host permissions justified, auth to the API works under the CSRF rules from Phase 1.
8. Final run: CI green, Playwright smoke on a Vercel preview deployment, Lighthouse, a manual two-user isolation check (user A cannot read/modify/see user B's folders, bookmarks, shares, presets, feedback).
9. Produce docs/RELEASE-CHECKLIST.md with the result of each item and open risks.

Done when
- Release checklist is complete with evidence, and every open risk has an owner and decision.
```

---

## Suggested order and sizing

| Phase | Risk | Rough size | Notes |
|---|---|---|---|
| 0 Foundations | Low | Small | Do first; unlocks safe refactors |
| 1 Security | Medium | Medium | Share password and CSP are the visible ones |
| 2 Data layer | **High** | Large | Needs a staging Supabase project; take a backup first |
| 3 Perf/data fetching | Medium | Medium | Depends on 2 only for SQL aggregates |
| 4 UI un-slop | Low | Medium | Can run before 1–3 |
| 5 Consolidation | **High (UI)** | Large | Guard with Phase 0 e2e tests |
| 6 Polish/a11y/routing | Medium | Medium | URL state touches the workspace router |
| 7 Release | Low | Small | Verification |
