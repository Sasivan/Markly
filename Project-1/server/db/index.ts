import { assertDatabaseStartupEnv, sqlite } from "./client";
import { getPgClient, getPostgresUrl } from "./pg-client";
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
 * Verifies live connectivity to the active database backend without leaking configuration details.
 */
export async function checkDatabaseHealth(): Promise<{
  reachable: boolean;
  driver: DatabaseDriver;
}> {
  const driver = getActiveDatabaseDriver();
  try {
    if (driver === "postgres") {
      const sqlClient = getPgClient();
      await sqlClient`SELECT 1`;
      return { reachable: true, driver };
    }
    sqlite.prepare("SELECT 1").get();
    return { reachable: true, driver };
  } catch {
    return { reachable: false, driver };
  }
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
