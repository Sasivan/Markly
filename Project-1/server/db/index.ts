import { assertDatabaseStartupEnv } from "./client";
import { getPostgresUrl } from "./pg-client";
import { PostgresRepository } from "./postgres-repository";
import { sqliteRepository } from "./sqlite-repository";
import type { IRepository } from "./types";

export type DatabaseDriver = "postgres" | "sqlite";

let cachedPgRepo: PostgresRepository | null = null;

export function getActiveDatabaseDriver(): DatabaseDriver {
  assertDatabaseStartupEnv();
  return getPostgresUrl() ? "postgres" : "sqlite";
}

/**
 * Selects the storage backend by environment:
 * - DATABASE_URL set -> PostgresRepository (production source of truth)
 * - Otherwise (dev/tests) -> SqliteRepository
 */
export function getRepository(): IRepository {
  const driver = getActiveDatabaseDriver();
  if (driver === "postgres") {
    if (!cachedPgRepo) {
      cachedPgRepo = new PostgresRepository();
    }
    return cachedPgRepo;
  }
  return sqliteRepository;
}

export type { IRepository } from "./types";
export { DEFAULT_USER_ID } from "./repository";
