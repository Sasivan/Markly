# Markly — Performance & Data Fetching Benchmark (`docs/perf.md`)

**Branch:** `ui-v3` (Phase 3)  
**Test Dataset:** 5,000 bookmarks across 20 nested folders, 50 domains (top domain = 400 rows), and 25 tags in local SQLite (`SqliteRepository`).

## 1. Summary of Phase 3 Improvements

1. **Keyset Cursor Pagination (`GET /api/bookmarks`)**
   - Default page size `limit=50` (clamped `[1, 200]`), deterministic keyset cursor encoding `(createdAt, id)` so ties never skip or duplicate rows.
   - Explicit `?all=true` opt-in retained for non-paginated workflows (e.g. export/graph sync), returning `totalCount`, `hasMore`, and `nextCursor`.
2. **Server-Side SQL Aggregates (`/api/stats`, `/api/domain/[domain]`)**
   - `getDomainStats` computes total count, total visits, folder distribution, alive/dead health counts, and tag distribution in SQL and caps returned sample rows to `LIMIT 100`.
3. **Typed API Client (`lib/api/`) + React Query (`lib/queries/`)**
   - Zod-parsed client wrappers (`bookmarksApi`, `foldersApi`, `workspaceApi`, `recycleBinApi`, `smartCollectionsApi`, `sharesApi`, `homeWidgetsApi`, `profileApi`, `feedbackApi`, `authApi`, `extensionApi`) with `AbortSignal` support and typed `ApiError`.
   - Centralized query keys (`queryKeys`), optimistic mutations with snapshot rollback and `toast.add` error notification, debounced search (`useDebouncedValue`), and 0 direct app-data `fetch(` calls remaining in `components/`.
4. **Virtualized Table (`components/table/bookmark-table.tsx`)**
   - Row virtualization via `@tanstack/react-virtual` (`useVirtualizer`) with bottom scroll auto-pagination and manual **Load more** control, preserving cross-page `rowSelection` keyed by bookmark `id` across loaded cursor pages and sorts.
5. **Response Caching, Conditional ETags & Server Timing (`server/timing.ts`)**
   - `Server-Timing: app;dur=<ms>` emitted on `/api/bookmarks`, `/api/stats`, `/api/workspace/bootstrap`, `/api/graph`, and `/api/domain/[domain]`, plus slow-request logging (`>= 200ms`).
   - Private authenticated GET routes emit `Cache-Control: private, no-store, max-age=0, must-revalidate` with weak `ETag` support (`304 Not Modified` on matching `If-None-Match`).
   - Only non-password public share GETs (`/api/shares/[token]`) emit `Cache-Control: public, s-maxage=30, stale-while-revalidate=60`; password-protected shares always emit `private, no-store, max-age=0, must-revalidate`.

## 2. 5,000-Bookmark Benchmark Results

Measured across 15 runs per operation (after 1 warmup query) against a 5,000-bookmark dataset:

| Operation | Payload Bytes | Latency p50 | Latency p95 | Improvement |
| --- | ---: | ---: | ---: | --- |
| Legacy full fetch (`all=true`, 5,000 rows) | 4,996,656 B (~4.77 MB) | 68.10 ms | 103.70 ms | Baseline |
| Cursor page 1 (`limit=50`) | 50,182 B (~49.0 KB) | 2.97 ms | 6.52 ms | **22.9x faster p50**, **99.0% smaller payload** |
| Cursor page 10 (`limit=50`, deep offset ~500) | 50,162 B (~49.0 KB) | 5.98 ms | 29.30 ms | Constant keyset window & 49 KB response |
| Paginated search (`limit=50&search=docs`) | 50,182 B (~49.0 KB) | 12.10 ms | 22.39 ms | Bounded 50-row response |
| Dashboard stats (`getDashboardStats`) | 3,195 B (~3.1 KB) | 81.77 ms | 119.71 ms | Summary payload only |
| Domain stats (`getDomainStats`, 400 matches, 100 sample rows) | 121,814 B (~119 KB) | 16.85 ms | 19.48 ms | Aggregates computed in SQL; sample rows capped |

## 3. Verification Commands

- TypeScript check: `npx tsc --noEmit`
- ESLint: `npm run lint`
- Unit & integration tests (including `tests/phase3-perf.test.ts`): `npm test`
- Production bundle: `npm run build`
- E2E regression tests: `npm run test:e2e`
