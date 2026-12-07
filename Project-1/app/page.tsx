import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { BookmarkRepository, DEFAULT_USER_ID } from "@/server/db/repository";
import { seedRichHierarchy } from "@/server/db/seed-rich-hierarchy";
import { SupabaseManager } from "@/server/supabase/supabase-client";
import { sqlite } from "@/server/db/client";
import { MarklyWorkspace } from "@/components/markly-workspace";
import { isUserAdmin } from "@/server/auth/admin";
import { log } from "@/server/log";
import type { User } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const initialView = (cookieStore.get("markly_active_view")?.value || "home") as any;
  const initialFolderId = cookieStore.get("markly_active_folder_id")?.value || null;
  const initialSidebarCollapsed = cookieStore.get("markly_sidebar_collapsed")?.value === "true";

  const emptyStats = {
    totalBookmarks: 0,
    totalFolders: 0,
    addedThisWeek: 0,
    deadLinks: 0,
    topDomain: "None",
    topDomains: [],
    tagDistribution: [],
    timeline: [],
  };

  try {
    const hasAuthCookie = cookieStore.getAll().some(
      (c) => c.name.includes("-auth-token") || c.name.startsWith("sb-")
    );

    let user: User | null = null;
    if (hasAuthCookie) {
      try {
        const supabase = await createClient();
        const userRes = await Promise.race([
          supabase.auth.getUser(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Auth timeout")), 2500)),
        ]);
        user = userRes?.data?.user || null;
      } catch (e) {
        log.warn("SSR getUser notice (offline or unauthenticated)", { error: e });
        user = null;
      }
    }

    if (!user) {
      // Unauthenticated / Guest explorer mode: clean starter library (3 folders, 6 bookmarks)
      BookmarkRepository.ensureDefaultUser();
      const demoUserId = DEFAULT_USER_ID;
      const folderTree = BookmarkRepository.getFolderTree(demoUserId) || [];
      const allFolders = BookmarkRepository.getAllFolders(demoUserId) || [];
      const bookmarks = BookmarkRepository.getBookmarks({ view: "all", includeArchived: true, userId: demoUserId }) || [];
      const stats = BookmarkRepository.getDashboardStats(demoUserId) || emptyStats;

      return (
        <MarklyWorkspace
          initialFolderTree={folderTree}
          initialFolders={allFolders}
          initialBookmarks={bookmarks}
          initialStats={stats}
          initialView={initialView}
          initialFolderId={initialFolderId}
          initialSidebarCollapsed={initialSidebarCollapsed}
        />
      );
    }

    // Authenticated user
    const isAdmin = isUserAdmin(user);

    try {
      await SupabaseManager.ensureUserSynced(user.id);
      if (isAdmin) {
        const existingHub = sqlite
          .prepare(`SELECT id FROM folders WHERE user_id = ? AND name = 'Core Engineering Hub'`)
          .get(user.id);
        if (!existingHub) {
          seedRichHierarchy(user.id);
        }
      } else {
        BookmarkRepository.ensureUser(user.id);
      }
    } catch (e) {
      log.warn("SSR sync user notice", { error: e });
      if (isAdmin) {
        const existingHub = sqlite
          .prepare(`SELECT id FROM folders WHERE user_id = ? AND name = 'Core Engineering Hub'`)
          .get(user.id);
        if (!existingHub) {
          seedRichHierarchy(user.id);
        }
      }
    }

    const folderTree = BookmarkRepository.getFolderTree(user.id) || [];
    const allFolders = BookmarkRepository.getAllFolders(user.id) || [];
    const bookmarks = BookmarkRepository.getBookmarks({ view: "all", includeArchived: true, userId: user.id }) || [];
    const stats = BookmarkRepository.getDashboardStats(user.id) || emptyStats;

    return (
      <MarklyWorkspace
        initialFolderTree={folderTree}
        initialFolders={allFolders}
        initialBookmarks={bookmarks}
        initialStats={stats}
        initialView={initialView}
        initialFolderId={initialFolderId}
        initialSidebarCollapsed={initialSidebarCollapsed}
      />
    );
  } catch (error) {
    log.error("HomePage SSR error (handled)", { error });
    BookmarkRepository.ensureDefaultUser();
    const demoUserId = DEFAULT_USER_ID;
    const folderTree = BookmarkRepository.getFolderTree(demoUserId) || [];
    const allFolders = BookmarkRepository.getAllFolders(demoUserId) || [];
    const bookmarks = BookmarkRepository.getBookmarks({ view: "all", includeArchived: true, userId: demoUserId }) || [];
    const stats = BookmarkRepository.getDashboardStats(demoUserId) || emptyStats;
    return (
      <MarklyWorkspace
        initialFolderTree={folderTree}
        initialFolders={allFolders}
        initialBookmarks={bookmarks}
        initialStats={stats}
        initialView={initialView}
        initialFolderId={initialFolderId}
        initialSidebarCollapsed={initialSidebarCollapsed}
      />
    );
  }
}