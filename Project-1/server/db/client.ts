import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { log } from "@/server/log";
import fs from "node:fs";
import path from "node:path";

export function assertDatabaseStartupEnv(): void {
  const isProdRuntime =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    process.env.MARKLY_ALLOW_SQLITE_IN_PROD !== "1";

  if (isProdRuntime && !process.env.DATABASE_URL?.trim()) {
    throw new Error(
      "FATAL: DATABASE_URL is required in production. Ephemeral SQLite fallback is disabled."
    );
  }
}

assertDatabaseStartupEnv();

const usePostgresOnly = Boolean(process.env.DATABASE_URL?.trim());
const dbPath = process.env.DATABASE_SQLITE_PATH
  ? process.env.DATABASE_SQLITE_PATH
  : path.join(process.cwd(), "data", "markly.db");

let sqlite: Database.Database = null as unknown as Database.Database;

if (!usePostgresOnly) {
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  sqlite = new Database(dbPath);
  try {
    sqlite.pragma("journal_mode = WAL");
  } catch (err) {
    log.warn("Failed to enable WAL mode on SQLite", { error: err });
  }
  try {
    sqlite.pragma("foreign_keys = ON");
  } catch (err) {
    log.warn("Failed to enable foreign_keys on SQLite", { error: err });
  }
}

// Initialize tables if they don't exist
export function initDbSchema() {
  try {
    if (!sqlite || typeof sqlite.exec !== "function") return;

    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        username TEXT UNIQUE,
        display_name TEXT,
        avatar_url TEXT,
        last_login_at INTEGER,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        parent_id TEXT,
        name TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT '📁',
        color TEXT NOT NULL DEFAULT 'gray',
        position INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (parent_id) REFERENCES folders(id) ON DELETE SET NULL
      );

      CREATE INDEX IF NOT EXISTS folders_user_parent_idx ON folders(user_id, parent_id);
      CREATE INDEX IF NOT EXISTS folders_user_pos_idx ON folders(user_id, position);

      CREATE TABLE IF NOT EXISTS bookmarks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        folder_id TEXT,
        url TEXT NOT NULL,
        canonical_url TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        icon_url TEXT,
        image_url TEXT,
        domain TEXT NOT NULL,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        is_archived INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'alive',
        visit_count INTEGER NOT NULL DEFAULT 0,
        last_visited_at INTEGER,
        last_clicked_at INTEGER,
        created_at INTEGER NOT NULL,
        search_text TEXT,
        FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
      );

      CREATE INDEX IF NOT EXISTS bookmarks_user_folder_idx ON bookmarks(user_id, folder_id);
      CREATE INDEX IF NOT EXISTS bookmarks_domain_idx ON bookmarks(domain);
      DROP INDEX IF EXISTS bookmarks_user_canonical_idx;
      CREATE INDEX IF NOT EXISTS bookmarks_user_canonical_idx ON bookmarks(user_id, canonical_url);

      CREATE TABLE IF NOT EXISTS tags (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#3b82f6',
        created_at INTEGER NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS tags_user_name_idx ON tags(user_id, name);

      CREATE TABLE IF NOT EXISTS bookmark_tags (
        bookmark_id TEXT NOT NULL,
        tag_id TEXT NOT NULL,
        PRIMARY KEY (bookmark_id, tag_id),
        FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS bookmark_tags_tag_idx ON bookmark_tags(tag_id);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS deleted_folders (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        deleted_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS deleted_bookmarks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        deleted_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS recycle_bin (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        item_id TEXT NOT NULL,
        title TEXT NOT NULL,
        original_folder_id TEXT,
        original_folder_name TEXT,
        icon TEXT,
        color TEXT,
        item_data TEXT NOT NULL,
        deleted_at INTEGER NOT NULL,
        retention_days INTEGER NOT NULL DEFAULT 30
      );

      CREATE INDEX IF NOT EXISTS recycle_bin_user_idx ON recycle_bin(user_id);
      CREATE INDEX IF NOT EXISTS recycle_bin_deleted_at_idx ON recycle_bin(deleted_at);

      CREATE TABLE IF NOT EXISTS feedbacks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_email TEXT,
        user_name TEXT,
        user_avatar TEXT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'feedback',
        status TEXT NOT NULL DEFAULT 'received',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS feedbacks_user_idx ON feedbacks(user_id);
      CREATE INDEX IF NOT EXISTS feedbacks_created_idx ON feedbacks(created_at);

      CREATE TABLE IF NOT EXISTS feedback_replies (
        id TEXT PRIMARY KEY,
        feedback_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_email TEXT,
        user_name TEXT,
        user_avatar TEXT,
        is_admin INTEGER NOT NULL DEFAULT 0,
        message TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (feedback_id) REFERENCES feedbacks(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS feedback_replies_fid_idx ON feedback_replies(feedback_id);

      CREATE TABLE IF NOT EXISTS smart_collections (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT 'Sparkles',
        color TEXT NOT NULL DEFAULT '#3b82f6',
        rules_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS smart_collections_user_idx ON smart_collections(user_id);

      CREATE TABLE IF NOT EXISTS shares (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        folder_id TEXT NOT NULL,
        share_token TEXT NOT NULL UNIQUE,
        password_hash TEXT,
        expires_at INTEGER,
        view_count INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS shares_token_idx ON shares(share_token);
      CREATE INDEX IF NOT EXISTS shares_user_folder_idx ON shares(user_id, folder_id);
      CREATE INDEX IF NOT EXISTS bookmarks_user_created_idx ON bookmarks(user_id, created_at);
      CREATE INDEX IF NOT EXISTS bookmarks_user_domain_idx ON bookmarks(user_id, domain);
      CREATE INDEX IF NOT EXISTS recycle_bin_user_deleted_idx ON recycle_bin(user_id, deleted_at);

      CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL DEFAULT 1,
        window_start INTEGER NOT NULL
      );
    `);

    // Ensure dynamic columns exist in bookmarks and users table
    try {
      const bmCols = sqlite.prepare("PRAGMA table_info(bookmarks)").all() as Array<{ name: string }>;
      if (!bmCols.some((c) => c.name === "notes")) {
        sqlite.exec("ALTER TABLE bookmarks ADD COLUMN notes TEXT;");
      }
      if (!bmCols.some((c) => c.name === "cached_content")) {
        sqlite.exec("ALTER TABLE bookmarks ADD COLUMN cached_content TEXT;");
      }
    } catch {}

    try {
      const userCols = sqlite.prepare("PRAGMA table_info(users)").all() as Array<{ name: string }>;
      if (!userCols.some((c) => c.name === "username")) {
        sqlite.exec("ALTER TABLE users ADD COLUMN username TEXT;");
        sqlite.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_username_idx ON users(username);");
      }
      if (!userCols.some((c) => c.name === "last_login_at")) {
        sqlite.exec("ALTER TABLE users ADD COLUMN last_login_at INTEGER;");
      }
    } catch {}
  } catch (schemaErr) {
    log.warn("Schema initialization warning", { error: schemaErr });
  }
}

// Initialize SQLite schema only when Postgres is not selected
if (!usePostgresOnly) {
  initDbSchema();
}

export const db = usePostgresOnly
  ? (null as unknown as ReturnType<typeof drizzle<typeof schema>>)
  : drizzle(sqlite, { schema });
export { sqlite };
