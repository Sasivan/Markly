import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { sqlite } from "@/server/db/client";
import { log } from "@/server/log";
import {
  provisionSupabaseSchema,
  syncAllLocalToSupabase,
  syncRemoteUserDownToLocal,
  syncSingleBookmark,
  syncSingleFolder,
  type BookmarkSyncPayload,
  type FolderSyncPayload,
} from "./supabase-sync";

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
  connectedAt?: number;
  autoSync?: boolean;
}

export class SupabaseManager {
  private static cachedClient: SupabaseClient | null = null;
  private static lastSyncMap = new Map<string, number>();
  private static inFlightSyncMap = new Map<
    string,
    Promise<{ success: boolean; synced: boolean; foldersCount: number; bookmarksCount: number }>
  >();

  static getConfig(): SupabaseConfig | null {
    const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const envServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    if (envUrl && envKey) {
      return { url: envUrl, anonKey: envKey, serviceRoleKey: envServiceKey };
    }
    return null;
  }

  static getAdminServiceClient(): SupabaseClient | null {
    if (this.cachedClient) return this.cachedClient;

    const config = this.getConfig();
    if (!config?.url || !config?.serviceRoleKey) return null;

    try {
      this.cachedClient = createClient(config.url, config.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      return this.cachedClient;
    } catch (e) {
      log.error("Error initializing Supabase admin client", { error: e });
      return null;
    }
  }

  /**
   * @deprecated Only for offline maintenance/migration utilities; user requests use getRepository().
   */
  static getClient(): SupabaseClient | null {
    return this.getAdminServiceClient();
  }

  static async testConnection(config: SupabaseConfig): Promise<{
    success: boolean;
    error?: string;
    tablesFound?: string[];
    schemaProvisioned?: boolean;
  }> {
    try {
      const pingKey = config.serviceRoleKey || config.anonKey;
      try {
        const pingRes = await fetch(`${config.url}/rest/v1/`, {
          headers: { apikey: pingKey, Authorization: `Bearer ${pingKey}` },
        });
        if (pingRes.status === 401 || pingRes.status === 403) {
          return { success: false, error: "Invalid API key or unauthorized. Please check your Supabase key." };
        }
      } catch (pingErr: unknown) {
        const msg = pingErr instanceof Error ? pingErr.message : "Unknown error";
        return { success: false, error: `Failed to reach Supabase project: ${msg}` };
      }

      const client = createClient(config.url, config.serviceRoleKey || config.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const tables = ["folders", "bookmarks", "tags", "bookmark_tags"];
      const existing: string[] = [];
      for (const t of tables) {
        try {
          const { error: tErr } = await client.from(t).select("*").limit(1);
          if (!tErr) existing.push(t);
        } catch {}
      }

      return { success: true, tablesFound: existing, schemaProvisioned: existing.length >= 3 };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "Failed to reach Supabase project",
      };
    }
  }

  static provisionSchema(client: SupabaseClient) {
    return provisionSupabaseSchema(client);
  }

  static syncLocalToSupabase() {
    return syncAllLocalToSupabase(this.getClient());
  }

  static syncFolder(
    folder: FolderSyncPayload,
    operation: "upsert" | "delete",
    options?: { mode?: "move_up" | "delete_all"; newParentId?: string | null }
  ) {
    return syncSingleFolder(this.getClient(), folder, operation, options);
  }

  static syncBookmark(bookmark: BookmarkSyncPayload, operation: "upsert" | "delete") {
    return syncSingleBookmark(this.getClient(), bookmark, operation);
  }

  static invalidateUserSyncCache(userId?: string) {
    if (userId) {
      this.lastSyncMap.set(userId, 0);
    } else {
      this.lastSyncMap.clear();
    }
  }

  static async ensureUserSynced(
    userId: string,
    maxAgeMs: number = 4000
  ): Promise<{ success: boolean; synced: boolean; foldersCount: number; bookmarksCount: number }> {
    if (!userId || userId === "usr_default_markly") {
      return { success: true, synced: false, foldersCount: 0, bookmarksCount: 0 };
    }
    const client = this.getClient();
    if (!client) {
      return { success: false, synced: false, foldersCount: 0, bookmarksCount: 0 };
    }

    if (this.inFlightSyncMap.has(userId)) {
      return await this.inFlightSyncMap.get(userId)!;
    }

    const lastSync = this.lastSyncMap.get(userId) || 0;
    const now = Date.now();
    const userRow = sqlite.prepare(`SELECT id FROM users WHERE id = ?`).get(userId);

    if (!userRow || now - lastSync > maxAgeMs) {
      const syncPromise = (async () => {
        try {
          this.lastSyncMap.set(userId, Date.now());
          const res = await this.syncRemoteUserToLocal(userId);
          return {
            success: res.success,
            synced: true,
            foldersCount: res.foldersCount,
            bookmarksCount: res.bookmarksCount,
          };
        } finally {
          this.inFlightSyncMap.delete(userId);
        }
      })();

      this.inFlightSyncMap.set(userId, syncPromise);
      return await syncPromise;
    }

    return { success: true, synced: false, foldersCount: 0, bookmarksCount: 0 };
  }

  static syncRemoteUserToLocal(userId: string) {
    return syncRemoteUserDownToLocal(this.getClient(), userId);
  }
}
