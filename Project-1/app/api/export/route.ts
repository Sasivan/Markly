import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { exportToNetscapeHtml } from "@/server/import-export/netscape";
import { exportToCsv, exportToNotionCsv, exportToRaindropCsv } from "@/server/import-export/csv";
import { exportToMarkdown, exportToNotionToggleList, exportToObsidianCanvas } from "@/server/import-export/markdown";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") || "json";

    const repo = getRepository();
    const [bookmarks, folders] = await Promise.all([
      repo.getBookmarks({ userId: user.id, view: "all", includeArchived: true }),
      repo.getAllFolders(user.id),
    ]);

    const timestamp = new Date().toISOString().slice(0, 10);

    if (format === "markdown" || format === "md") {
      const md = exportToMarkdown(bookmarks, folders);
      return new NextResponse(md, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="markly-bookmarks-${timestamp}.md"`,
        },
      });
    }

    if (format === "notion") {
      const csv = exportToNotionCsv(bookmarks);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="markly-notion-${timestamp}.csv"`,
        },
      });
    }

    if (format === "raindrop") {
      const csv = exportToRaindropCsv(bookmarks);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="markly-raindrop-${timestamp}.csv"`,
        },
      });
    }

    if (format === "notion-toggle" || format === "toggle") {
      const toggleMd = exportToNotionToggleList(bookmarks, folders);
      return new NextResponse(toggleMd, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="markly-notion-toggles-${timestamp}.md"`,
        },
      });
    }

    if (format === "canvas" || format === "obsidian-canvas") {
      const canvasJson = exportToObsidianCanvas(bookmarks, folders);
      return new NextResponse(canvasJson, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="markly-mindmap-${timestamp}.canvas"`,
        },
      });
    }

    if (format === "html") {
      const html = exportToNetscapeHtml(bookmarks, folders);
      return new NextResponse(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="markly-bookmarks-${timestamp}.html"`,
        },
      });
    }

    if (format === "csv") {
      const csv = exportToCsv(bookmarks);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="markly-bookmarks-${timestamp}.csv"`,
        },
      });
    }

    if (format === "account") {
      const [profile, smartCollections, shares, recycleBin, feedback] = await Promise.all([
        repo.getUserById(user.id),
        repo.getSmartCollections(user.id),
        repo.getUserShares(user.id),
        repo.getRecycleBinItems(user.id),
        repo.getFeedbacks(user.id),
      ]);

      const safeProfile = profile
        ? {
            id: profile.id,
            username: profile.username,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
            createdAt: profile.createdAt,
          }
        : null;

      return new NextResponse(
        JSON.stringify(
          {
            exportFormat: "markly-account",
            exportedAt: new Date().toISOString(),
            profile: safeProfile,
            folders,
            bookmarks,
            smartCollections,
            shares: shares.map((s) => ({
              id: s.id,
              folderId: s.folderId,
              shareToken: s.shareToken,
              viewCount: s.viewCount,
              expiresAt: s.expiresAt,
              createdAt: s.createdAt,
            })),
            recycleBin,
            feedback,
          },
          null,
          2
        ),
        {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="markly-account-export-${timestamp}.json"`,
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // Default: JSON
    return new NextResponse(JSON.stringify({ bookmarks, folders, exportedAt: new Date().toISOString() }, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="markly-bookmarks-${timestamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/export failed", { error });
    return NextResponse.json({ success: false, error: "Failed to export data" }, { status: 500 });
  }
}