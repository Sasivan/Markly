import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_USER_ID, getRepository } from "@/server/db";
import { MarklyWorkspace } from "@/components/markly-workspace";
import { isUserAdmin } from "@/server/auth/admin";
import { log } from "@/server/log";
import type { User } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const initialView = (cookieStore.get("markly_active_view")?.value || "home") as
    | "home"
    | "all"
    | "collections"
    | "favorites"
    | "recent"
    | "unsorted"
    | "archive"
    | "trash"
    | "graph"
    | "insights"
    | "database"
    | "profile"
    | "feedback"
    | "shared";
  const initialFolderId = cookieStore.get("markly_active_folder_id")?.value || null;
  const initialSidebarCollapsed =
    cookieStore.get("markly_sidebar_collapsed")?.value === "true";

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

  const repo = getRepository();

  try {
    const hasAuthCookie = cookieStore
      .getAll()
      .some((c) => c.name.includes("-auth-token") || c.name.startsWith("sb-"));

    let user: User | null = null;
    if (hasAuthCookie) {
      try {
        const supabase = await createClient();
        const userRes = await Promise.race([
          supabase.auth.getUser(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Auth timeout")), 2500)
          ),
        ]);
        user = userRes?.data?.user || null;
      } catch (e) {
        log.warn("SSR getUser notice (offline or unauthenticated)", { error: e });
        user = null;
      }
    }

    if (!user) {
      await repo.ensureDefaultUser();
      const demoUserId = DEFAULT_USER_ID;
      const [folderTree, allFolders, bookmarks, stats] = await Promise.all([
        repo.getFolderTree(demoUserId),
        repo.getAllFolders(demoUserId),
        repo.getBookmarks({ view: "all", includeArchived: true, userId: demoUserId }),
        repo.getDashboardStats(demoUserId),
      ]);

      return (
        <MarklyWorkspace
          initialFolderTree={folderTree || []}
          initialFolders={allFolders || []}
          initialBookmarks={bookmarks || []}
          initialStats={stats || emptyStats}
          initialView={initialView}
          initialFolderId={initialFolderId}
          initialSidebarCollapsed={initialSidebarCollapsed}
        />
      );
    }

    const isAdmin = isUserAdmin(user);
    await repo.ensureUser(user.id, user.email || undefined);
    if (isAdmin) {
      await repo.ensureAdminStarterData(user.id);
    } else {
      await repo.ensureUserStarterData(user.id);
    }

    const [folderTree, allFolders, bookmarks, stats] = await Promise.all([
      repo.getFolderTree(user.id),
      repo.getAllFolders(user.id),
      repo.getBookmarks({ view: "all", includeArchived: true, userId: user.id }),
      repo.getDashboardStats(user.id),
    ]);

    return (
      <MarklyWorkspace
        initialFolderTree={folderTree || []}
        initialFolders={allFolders || []}
        initialBookmarks={bookmarks || []}
        initialStats={stats || emptyStats}
        initialView={initialView}
        initialFolderId={initialFolderId}
        initialSidebarCollapsed={initialSidebarCollapsed}
      />
    );
  } catch (error) {
    log.error("HomePage SSR error (handled)", { error });
    await repo.ensureDefaultUser();
    const demoUserId = DEFAULT_USER_ID;
    const [folderTree, allFolders, bookmarks, stats] = await Promise.all([
      repo.getFolderTree(demoUserId),
      repo.getAllFolders(demoUserId),
      repo.getBookmarks({ view: "all", includeArchived: true, userId: demoUserId }),
      repo.getDashboardStats(demoUserId),
    ]);
    return (
      <MarklyWorkspace
        initialFolderTree={folderTree || []}
        initialFolders={allFolders || []}
        initialBookmarks={bookmarks || []}
        initialStats={stats || emptyStats}
        initialView={initialView}
        initialFolderId={initialFolderId}
        initialSidebarCollapsed={initialSidebarCollapsed}
      />
    );
  }
}
