import Database from "better-sqlite3";
import postgres from "postgres";
import fs from "node:fs";
import path from "node:path";

interface CliOptions {
  dryRun: boolean;
  sqlitePath: string;
  postgresUrl: string;
}

function parseCliArgs(argv: string[]): CliOptions {
  const dryRun = argv.includes("--dry-run");
  let sqlitePath =
    process.env.DATABASE_SQLITE_PATH || path.join(process.cwd(), "data", "markly.db");
  const idx = argv.indexOf("--sqlite");
  if (idx !== -1 && argv[idx + 1]) {
    sqlitePath = path.resolve(argv[idx + 1]);
  }
  const postgresUrl = process.env.DATABASE_URL?.trim() || "";
  return { dryRun, sqlitePath, postgresUrl };
}

function sortFoldersTopologically<
  T extends { id: string; parent_id: string | null }
>(rows: T[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const visited = new Set<string>();
  const ordered: T[] = [];

  function visit(row: T) {
    if (visited.has(row.id)) return;
    visited.add(row.id);
    if (row.parent_id && byId.has(row.parent_id)) {
      visit(byId.get(row.parent_id)!);
    }
    ordered.push(row);
  }

  for (const r of rows) visit(r);
  return ordered;
}

export async function runSqliteToPostgresMigration(options: CliOptions) {
  if (!fs.existsSync(options.sqlitePath)) {
    throw new Error(`SQLite database not found at: ${options.sqlitePath}`);
  }
  if (!options.dryRun && !options.postgresUrl) {
    throw new Error("DATABASE_URL is required unless --dry-run is set.");
  }

  const sqlite = new Database(options.sqlitePath, { readonly: true });

  const readTableRows = (tableName: string): Array<Record<string, unknown>> => {
    const exists = sqlite
      .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(tableName);
    if (!exists) return [];
    return sqlite.prepare(`SELECT * FROM "${tableName}"`).all() as Array<
      Record<string, unknown>
    >;
  };

  const users = readTableRows("users");
  const folders = sortFoldersTopologically(
    readTableRows("folders") as Array<{
      id: string;
      parent_id: string | null;
      [k: string]: unknown;
    }>
  );
  const bookmarks = readTableRows("bookmarks");
  const tags = readTableRows("tags");
  const bookmarkTags = readTableRows("bookmark_tags");
  const recycleBin = readTableRows("recycle_bin");
  const shares = readTableRows("shares");
  const smartCollections = readTableRows("smart_collections");
  const feedbacks = readTableRows("feedbacks");
  const feedbackReplies = readTableRows("feedback_replies");
  const userSettings = readTableRows("user_settings");

  const counts = {
    users: users.length,
    folders: folders.length,
    bookmarks: bookmarks.length,
    tags: tags.length,
    bookmarkTags: bookmarkTags.length,
    recycleBin: recycleBin.length,
    shares: shares.length,
    smartCollections: smartCollections.length,
    feedbacks: feedbacks.length,
    feedbackReplies: feedbackReplies.length,
    userSettings: userSettings.length,
  };

  if (options.dryRun) {
    sqlite.close();
    return { dryRun: true, counts };
  }

  const sql = postgres(options.postgresUrl, { max: 4 });
  try {
    await sql.begin(async (tx) => {
      for (const u of users) {
        await tx`
          INSERT INTO public.users (id, email, username, display_name, avatar_url, last_login_at, created_at)
          VALUES (${String(u.id)}, ${String(u.email)}, ${(u.username as string) ?? null}, ${(u.display_name as string) ?? null}, ${(u.avatar_url as string) ?? null}, ${(u.last_login_at as number) ?? null}, ${Number(u.created_at)})
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const f of folders) {
        await tx`
          INSERT INTO public.folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
          VALUES (${String(f.id)}, ${String(f.user_id)}, ${(f.parent_id as string) ?? null}, ${String(f.name)}, ${String(f.icon || "📁")}, ${String(f.color || "gray")}, ${Number(f.position || 0)}, ${Number(f.created_at)}, ${Number(f.updated_at)})
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const b of bookmarks) {
        await tx`
          INSERT INTO public.bookmarks (
            id, user_id, folder_id, url, canonical_url, title, description,
            icon_url, image_url, domain, is_favorite, is_archived, status,
            visit_count, last_visited_at, last_clicked_at, created_at, search_text, notes, cached_content
          )
          VALUES (
            ${String(b.id)}, ${String(b.user_id)}, ${(b.folder_id as string) ?? null}, ${String(b.url)}, ${String(b.canonical_url || b.url)},
            ${String(b.title)}, ${(b.description as string) ?? null}, ${(b.icon_url as string) ?? null}, ${(b.image_url as string) ?? null},
            ${String(b.domain)}, ${Boolean(b.is_favorite)}, ${Boolean(b.is_archived)}, ${String(b.status || "alive")},
            ${Number(b.visit_count || 0)}, ${(b.last_visited_at as number) ?? null}, ${(b.last_clicked_at as number) ?? null},
            ${Number(b.created_at)}, ${(b.search_text as string) ?? null}, ${(b.notes as string) ?? null}, ${(b.cached_content as string) ?? null}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const t of tags) {
        await tx`
          INSERT INTO public.tags (id, user_id, name, color, created_at)
          VALUES (${String(t.id)}, ${String(t.user_id)}, ${String(t.name)}, ${String(t.color || "#3b82f6")}, ${Number(t.created_at)})
          ON CONFLICT (user_id, name) DO NOTHING
        `;
      }

      for (const bt of bookmarkTags) {
        await tx`
          INSERT INTO public.bookmark_tags (bookmark_id, tag_id)
          VALUES (${String(bt.bookmark_id)}, ${String(bt.tag_id)})
          ON CONFLICT (bookmark_id, tag_id) DO NOTHING
        `;
      }

      for (const rb of recycleBin) {
        await tx`
          INSERT INTO public.recycle_bin (
            id, user_id, item_type, item_id, title, original_folder_id,
            original_folder_name, icon, color, item_data, deleted_at, retention_days
          )
          VALUES (
            ${String(rb.id)}, ${String(rb.user_id)}, ${String(rb.item_type)}, ${String(rb.item_id)}, ${String(rb.title)},
            ${(rb.original_folder_id as string) ?? null}, ${(rb.original_folder_name as string) ?? null},
            ${(rb.icon as string) ?? null}, ${(rb.color as string) ?? null},
            ${String(rb.item_data)}, ${Number(rb.deleted_at)}, ${Number(rb.retention_days ?? 30)}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const s of shares) {
        await tx`
          INSERT INTO public.shares (id, user_id, folder_id, share_token, password_hash, expires_at, view_count, created_at, updated_at)
          VALUES (
            ${String(s.id)}, ${String(s.user_id)}, ${String(s.folder_id)}, ${String(s.share_token)},
            ${(s.password_hash as string) ?? null}, ${(s.expires_at as number) ?? null},
            ${Number(s.view_count || 0)}, ${Number(s.created_at)}, ${Number(s.updated_at)}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const sc of smartCollections) {
        await tx`
          INSERT INTO public.smart_collections (id, user_id, name, icon, color, rules_json, created_at)
          VALUES (
            ${String(sc.id)}, ${String(sc.user_id)}, ${String(sc.name)}, ${String(sc.icon || "Sparkles")},
            ${String(sc.color || "#3b82f6")}, ${String(sc.rules_json)}, ${Number(sc.created_at)}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const fb of feedbacks) {
        await tx`
          INSERT INTO public.feedbacks (id, user_id, user_email, user_name, user_avatar, title, message, category, status, created_at, updated_at)
          VALUES (
            ${String(fb.id)}, ${String(fb.user_id)}, ${(fb.user_email as string) ?? null}, ${(fb.user_name as string) ?? null},
            ${(fb.user_avatar as string) ?? null}, ${String(fb.title)}, ${String(fb.message)},
            ${String(fb.category || "feedback")}, ${String(fb.status || "received")},
            ${Number(fb.created_at)}, ${Number(fb.updated_at)}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const fbr of feedbackReplies) {
        await tx`
          INSERT INTO public.feedback_replies (id, feedback_id, user_id, user_email, user_name, user_avatar, is_admin, message, created_at)
          VALUES (
            ${String(fbr.id)}, ${String(fbr.feedback_id)}, ${String(fbr.user_id)}, ${(fbr.user_email as string) ?? null},
            ${(fbr.user_name as string) ?? null}, ${(fbr.user_avatar as string) ?? null},
            ${Boolean(fbr.is_admin)}, ${String(fbr.message)}, ${Number(fbr.created_at)}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const setting of userSettings) {
        await tx`
          INSERT INTO public.user_settings (key, value)
          VALUES (${String(setting.key)}, ${String(setting.value)})
          ON CONFLICT (key) DO NOTHING
        `;
      }
    });
  } finally {
    await sql.end();
    sqlite.close();
  }

  return { dryRun: false, counts };
}

if (require.main === module) {
  const opts = parseCliArgs(process.argv.slice(2));
  runSqliteToPostgresMigration(opts)
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
