# Markly API Security Audit Matrix (Phase 1)

Audit baseline: branch `ui-v3` (`Project-1/app/api/**`, 36 routes).
Global invariants:
- Server identity comes strictly from `supabase.auth.getUser()` via `requireUser(req)`.
- Every mutating route (`POST`/`PATCH`/`PUT`/`DELETE`) validates Origin/`Sec-Fetch-Site` via `validateCsrfOrigin`.
- Every user-owned query filters by `user_id = user.id`.
- Errors use `@/server/log` (redacting emails, tokens, and Gemini API keys) and return generic JSON error strings.

| Route | Methods | Auth Check | Validation | Ownership Filter | Generic Errors | Rate Limit | CSRF | Notes / Phase 1 Hardening |
|---|---|---|---|---|---|---|---|---|
| `/api/ai/suggest` | POST | `requireUser(req)` | Zod (`aiSuggestSchema`) | Folders scoped by `user.id` | Yes (`log.error`) | `checkRateLimitAsync` (`20/m`) | Strict | Gemini key read from header only, never stored or logged. |
| `/api/auth/check-username` | GET | Public (optional session check) | Regex + reserved list | Excludes caller `user.id` | Yes (`log.error`) | `checkRateLimitAsync` (`20/m` IP) | Safe GET | Never calls `auth.admin.listUsers`. |
| `/api/auth/login` | POST | Public pre-auth | Zod (`loginSchema`) | Resolves username server-side | Yes (`log.error`) | `checkRateLimitAsync` (`10/m` IP+ID) | Public login | Returns generic `401`; never leaks email on username login. |
| `/api/auth/resolve-identifier` | GET, POST | `410 Gone` | N/A | N/A | Static message | N/A | N/A | Deprecated & disabled. |
| `/api/auth/sync-user` | POST | `requireUser(req)` | Session user | `user.id` scoped | Yes (`log.error`) | N/A | Strict | Removed hardcoded email & guest fallback in Phase 1. |
| `/api/bookmarks` | GET, POST | `requireUser(req)` | Zod (`createBookmarkSchema`) | `userId: user.id` | Yes (`log.error`) | N/A | Strict | Safe URL normalization on POST. |
| `/api/bookmarks/[id]` | GET, PATCH, DELETE | `requireUser(req)` | Body normalization | `id + user.id` | Yes (`log.error`) | N/A | Strict | Returns `404` on cross-user access. |
| `/api/bookmarks/[id]/ai-summary` | POST | `requireUser(req)` | Zod (`summaryRequestSchema`) | `getBookmarkById(id, user.id)` | Yes (`log.error`) | `checkRateLimitAsync` (`20/m`) | Strict | Added per-user rate limit & key non-logging in Phase 1. |
| `/api/bookmarks/[id]/copy` | POST | `requireUser(req)` | Zod (`copyBookmarkSchema`) | `getBookmarkById(id, user.id)` | Yes (fixed) | N/A | Strict | Removed raw `error.message` in Phase 1. |
| `/api/bookmarks/[id]/visit` | POST | `requireUser(req)` | Param `id` | `recordVisit(id, user.id)` | Yes (`log.error`) | N/A | Strict | Returns `404` for cross-user target. |
| `/api/bookmarks/bulk` | POST | `requireUser(req)` | Zod (`bulkActionSchema`) | `user.id` on all bulk ops | Yes (`log.error`) | N/A | Strict | Added Zod validation & max array cap (`500`). |
| `/api/bookmarks/bulk-copy` | POST | `requireUser(req)` | Zod (`bulkCopySchema`) | `bulkCopyBookmarks(..., user.id)` | Yes (fixed) | N/A | Strict | Removed raw `error.message` in Phase 1. |
| `/api/bookmarks/stash-tabs` | POST | `requireUser(req)` | Zod (`stashTabsSchema`) | `stashOpenTabs(user.id, ...)` | Yes (`log.error`) | `checkRateLimitAsync` (`10/m`) | Strict | Added Zod URL/array validation & rate limit in Phase 1. |
| `/api/domain/[domain]` | GET | `requireUser()` | Param check | `getDomainStats(domain, user.id)` | Yes (`log.error`) | N/A | Safe GET | User-scoped stats only. |
| `/api/export` | GET | `requireUser()` | Format switch | `userId: user.id` | Yes (`log.error`) | N/A | Safe GET | Exports only authenticated user's bookmarks/folders. |
| `/api/feedback` | GET, POST | `requireUser(req)` | Zod (`createFeedbackSchema`) | `user.id` or `isUserAdmin(user)` | Yes (`log.error`) | N/A | Strict | Admin verified server-side only. |
| `/api/feedback/[id]` | DELETE | `requireUser(req)` + `isUserAdmin` | Param `id` | Admin only (`403`) | Yes (`log.error`) | N/A | Strict | Server enforces admin privileges. |
| `/api/feedback/[id]/reply` | POST | `requireUser(req)` | Zod (`replySchema`) | Owner or admin (`404` otherwise) | Yes (`log.error`) | N/A | Strict | Removed personal name string from support reply. |
| `/api/feedback/[id]/status` | PATCH | `requireUser(req)` + `isUserAdmin` | Zod (`statusSchema`) | Admin only (`403`) | Yes (`log.error`) | N/A | Strict | Server enforces admin privileges. |
| `/api/folders` | GET, POST | `requireUser(req)` | Zod (`createFolderSchema`) | `userId: user.id` + parent ownership | Yes (`log.error`) | N/A | Strict | Added Zod validation in Phase 1. |
| `/api/folders/[id]` | GET, PATCH, DELETE, POST | `requireUser(req)` | Param + payload checks | `id + user.id` | Yes (`log.error`) | N/A | Strict | Protects system `__UNSORTED__` folder. |
| `/api/folders/[id]/copy` | POST | `requireUser(req)` | Zod (`copyFolderSchema`) | `getFolderById(id, user.id)` | Yes (fixed) | N/A | Strict | Removed raw `error.message` in Phase 1. |
| `/api/folders/reorder` | POST | `requireUser(req)` | Zod (`reorderSchema`) | `user.id` + cyclic protection | Yes (`log.error`) | N/A | Strict | Added Zod validation in Phase 1. |
| `/api/graph` | GET | `requireUser()` | Param parsing | `folderId` + `userId: user.id` | Yes (`log.error`) | N/A | Safe GET | Cross-user folder returns `404`. |
| `/api/health-check` | POST | `requireUser(req)` | Bookmark ownership | `userId: user.id` + SSRF guard | Yes (`log.error`) | `checkRateLimitAsync` (`2/m`) | Strict | Uses SSRF guard across redirects (`max 50`). |
| `/api/home-widgets` | GET, PUT | `requireUser(req)` | Zod (`putWidgetsBodySchema`, 64KB cap) | `.eq("user_id", user.id)` + RLS | Yes | N/A | Strict | Strict payload/widget caps enforced. |
| `/api/import` | POST | `requireUser(req)` | File presence + 10MB cap + parser | `userId: user.id` | Yes (`log.error`) | `checkRateLimitAsync` (`5/m`) | Strict | Added 10MB upload size cap in Phase 1. |
| `/api/recycle-bin` | GET, DELETE, PATCH | `requireUser(req)` | Zod (`retentionSchema`) | `user.id` scoped | Yes (`log.error`) | N/A | Strict | Retention restricted to `[0, 1, 7, 15, 30]`. |
| `/api/recycle-bin/[id]` | POST, DELETE | `requireUser(req)` | Param `id` | `user.id` in repository | Yes (`log.error`) | N/A | Strict | Added 401/isolation coverage in Phase 1. |
| `/api/scrape` | POST | `requireUser(req)` | Zod (`ScrapeSchema`) + URL + SSRF | `userId: user.id` + folder check | Yes (`log.error`) | `checkRateLimitAsync` (`30/m`) | Strict | Private IPs & metadata endpoints blocked. |
| `/api/shares` | GET, POST, DELETE | `requireUser(req)` | Zod (`createShareSchema`) + token param | Folder ownership + `user.id` | Yes (`log.error`) | N/A | Strict | Uses scrypt hash, `>=128-bit` CSPRNG tokens, never returns `passwordHash`. |
| `/api/shares/[token]` | GET, POST | Public share token | Zod (`unlockSchema`) on POST | Whitelisted public fields only | Yes (`log.error`) | `checkRateLimitAsync` (`10/m` token+IP) | Public token POST | Query password removed; scrypt verify + legacy base64 auto-upgrade. |
| `/api/smart-collections` | GET, POST, DELETE | `requireUser(req)` | Zod (`createCollectionSchema`) | `user.id` scoped | Yes (`log.error`) | N/A | Strict | Added Zod validation & payload size limit. |
| `/api/stats` | GET | `requireUser()` | Folder param check | `getFolderById` + `userId: user.id` | Yes (`log.error`) | N/A | Safe GET | Cross-user folder returns `404`. |
| `/api/user/profile` | GET, POST | `requireUser(req)` | Zod (`ProfileUpdateSchema`) | `id = user.id` + RLS | Yes (`log.error`) | N/A | Strict | Returns server-computed `isAdmin` flag without leaking `ADMIN_EMAIL`. |
| `/api/workspace/bootstrap` | GET | `requireUser()` | N/A | `userId: user.id` + server `isUserAdmin` | Yes (`log.error`) | N/A | Safe GET | Removed hardcoded email prefix; returns `isAdmin`. |

## Content Security Policy Exceptions & Design

- `proxy.ts` issues a per-request cryptographic nonce (`x-nonce` request header + `Content-Security-Policy` header on both request and response), read by `app/layout.tsx` and passed to inline accent boot `<script nonce={nonce}>` and `<NextThemesProvider nonce={nonce}>`.
- `app/providers.tsx` sets `z.config({ jitless: true })` so Zod v4 schema parsing does not probe `new Function("")` in strict CSP browsers.
- **Production (`NODE_ENV === "production"`):** `script-src 'self' 'nonce-<nonce>' 'strict-dynamic'` (zero `'unsafe-eval'`, zero `'unsafe-inline'` for scripts).
- **Documented Exceptions & Observed Third-Party Probes:**
  1. `script-src ... 'unsafe-eval'` in **`NODE_ENV === "development"` only** (standard Next.js/React requirement for dev source-map stack reconstruction; never included in production).
  2. `style-src 'self' 'unsafe-inline'` (required for component inline style attributes, floating positioning in `@base-ui/react`, Recharts/canvas sizing, and user accent CSS variable updates).
  3. **Bundled `util` / `is-generator-function` polyfill:** During initial production load under Playwright, the Next.js browser `util` polyfill executes a guarded `try { Function("return function*() {}")() } catch {}` probe once and falls back cleanly without any console error or UI impact.
