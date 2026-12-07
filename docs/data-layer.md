# Markly Production Data Layer Architecture (Phase 2)

## Overview
- **Production (`DATABASE_URL` set):** `getRepository()` ([server/db/index.ts](file:///c:/sasivan/Mio/Project-1/server/db/index.ts)) selects `PostgresRepository` ([server/db/postgres-repository.ts](file:///c:/sasivan/Mio/Project-1/server/db/postgres-repository.ts)), reading and writing directly against Supabase PostgreSQL via Drizzle ORM + `postgres` connection pooling ([server/db/pg-client.ts](file:///c:/sasivan/Mio/Project-1/server/db/pg-client.ts)).
- **Local Development & Unit Tests (`DATABASE_URL` unset):** `getRepository()` selects `SqliteRepository` ([server/db/sqlite-repository.ts](file:///c:/sasivan/Mio/Project-1/server/db/sqlite-repository.ts)).
- **Fail-Loudly Guarantee:** `assertDatabaseStartupEnv()` throws immediately at startup if `NODE_ENV === "production"` (outside `next build`) lacks `DATABASE_URL`. The legacy ephemeral `:memory:` fallback and `{} as any` branch were removed.
- **No Production Sync Layer:** `ensureUserSynced`, `syncFolder`, `syncBookmark`, and fire-and-forget Supabase replication calls have been removed from `app/api/**`, `app/page.tsx`, and `server/db/repository.ts`.

---

## Multi-Tenant Isolation Model (Choice B + Defense-in-Depth RLS)

We chose **Choice (b)**: direct pooled PostgreSQL connections via `DATABASE_URL` combined with strict mandatory `user_id` predicates inside every `PostgresRepository` query, **plus** Supabase Row Level Security (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) on every tenant table (`users`, `folders`, `bookmarks`, `tags`, `bookmark_tags`, `deleted_folders`, `deleted_bookmarks`, `recycle_bin`, `shares`, `smart_collections`, `presets`, `dashboard_widgets`, `feedbacks`, `feedback_replies`, `audit_logs`, `rate_limits`).

**Rationale:**
1. Preserves persistent HTTP connection pooling (`pg_pool_max`) and multi-statement ACID transactions (`db.transaction`) cleanly inside Next.js serverless routes without per-query JWT claim round-trips on every pooled connection acquire.
2. Enforced cross-user isolation is verified by parameterized Vitest contract tests (`tests/repository-contract.test.ts`) running against both SQLite and PostgreSQL.
3. The Supabase `SUPABASE_SERVICE_ROLE_KEY` is restricted exclusively to `SupabaseManager.getAdminServiceClient()` (explicitly named admin/maintenance helper) and is never used in normal user CRUD routes.

---

## Environment Variables

| Variable | Required In | Purpose |
|---|---|---|
| `DATABASE_URL` | Production / Staging | PostgreSQL pooled connection string (e.g., Supabase transaction/session pooler URI). Selects `PostgresRepository`. |
| `PG_POOL_MAX` | Optional (Prod) | Max connections per serverless instance (default `10`). |
| `DATABASE_SQLITE_PATH` | Local dev / Tests | Path to local SQLite file (default `./data/markly.db`). Ignored when `DATABASE_URL` is set. |
| `TEST_DATABASE_URL` | CI / Local PG tests | PostgreSQL connection string used by `tests/repository-contract.test.ts` to run the parameterized suite against real Postgres. |
| `MARKLY_ALLOW_SQLITE_IN_PROD` | Local `next start` test only | Set `1` only for local Playwright verification of production builds without Postgres. Never set in real production. |

---

## Migrations & SQLite-to-Postgres Data Transfer

1. Apply migrations in order up through `supabase/migrations/011_postgres_source_of_truth.sql` (adds full schema parity, required B-tree/GIN indexes including `bookmarks(user_id, created_at)`, `bookmarks(user_id, domain)`, `tags(user_id, name)`, `recycle_bin(user_id, deleted_at)`, `shares(share_token)`, `search_vector` GIN full-text index, and `FORCE ROW LEVEL SECURITY`).
2. Dry-run existing SQLite export counts:
   ```bash
   npx tsx scripts/migrate-sqlite-to-postgres.ts --dry-run --sqlite ./data/markly.db
   ```
3. Run idempotent migration (uses `ON CONFLICT DO NOTHING` inside a single Postgres transaction):
   ```bash
   DATABASE_URL="postgres://..." npx tsx scripts/migrate-sqlite-to-postgres.ts --sqlite ./data/markly.db
   ```

---

## Rollback Plan

If a production issue requires rolling back the application deploy:
1. All existing rows in PostgreSQL use immutable IDs and `BIGINT` epoch-ms timestamps compatible with previous sync schemas.
2. Re-deploy the previous application release revision while keeping `011_postgres_source_of_truth.sql` tables/indexes intact (indexes and `FORCE RLS` are backward-compatible additive protections).
3. If `011` column normalization (`shares` / `smart_collections`) needs reverting on a pre-existing Supabase database, restore from Supabase Point-in-Time Recovery (PITR) snapshot taken prior to running `011_postgres_source_of_truth.sql`.
