import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as pgSchema from "./pg-schema";

let pgSql: postgres.Sql | null = null;
let pgDb: PostgresJsDatabase<typeof pgSchema> | null = null;
let activeUrl: string | null = null;

export function getPostgresUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : null;
}

export function getPgClient(): postgres.Sql {
  const url = getPostgresUrl();
  if (!url) {
    throw new Error("Postgres connection requested without DATABASE_URL configured.");
  }

  if (!pgSql || activeUrl !== url) {
    pgSql = postgres(url, {
      max: Number(process.env.PG_POOL_MAX || 10),
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    pgDb = drizzle(pgSql, { schema: pgSchema });
    activeUrl = url;
  }

  return pgSql;
}

export function getPgDb(): PostgresJsDatabase<typeof pgSchema> {
  getPgClient();
  if (!pgDb) {
    throw new Error("Failed to initialize Drizzle Postgres database instance.");
  }
  return pgDb;
}

export async function closePgClient(): Promise<void> {
  if (pgSql) {
    await pgSql.end({ timeout: 5 });
    pgSql = null;
    pgDb = null;
    activeUrl = null;
  }
}
