import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import type { ImportBatchBookmarkItem } from "@/server/db/types";
import { parseNetscapeHtml } from "@/server/import-export/netscape";
import { parseCsv } from "@/server/import-export/csv";
import { normalizeUrl } from "@/server/scraper/url";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { checkRateLimitAsync } from "@/server/scraper/ratelimit";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_IMPORT_BYTES = 10 * 1024 * 1024; // 10MB cap

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);

    // Rate limiting: 5 imports per minute per user
    const rateLimit = await checkRateLimitAsync(`import:user:${user.id}`, 5, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many import requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }
    if (file.size > MAX_IMPORT_BYTES) {
      return NextResponse.json(
        { success: false, error: "Import file exceeds 10MB limit" },
        { status: 400 }
      );
    }

    const text = await file.text();
    const filename = file.name.toLowerCase();

    const batchItems: ImportBatchBookmarkItem[] = [];
    let folderNamesToEnsure: string[] = [];

    if (
      filename.endsWith(".html") ||
      filename.endsWith(".htm") ||
      text.includes("NETSCAPE-Bookmark-file-1")
    ) {
      const parsed = parseNetscapeHtml(text);
      folderNamesToEnsure = parsed.folders;

      for (const item of parsed.bookmarks) {
        try {
          const { url, canonicalUrl, domain } = normalizeUrl(item.url);
          batchItems.push({
            url,
            canonicalUrl,
            title: item.title || domain,
            domain,
            folderName: item.folderName || null,
            tagNames: item.tags,
          });
        } catch {
          continue;
        }
      }
    } else if (filename.endsWith(".json")) {
      const data = JSON.parse(text);
      const bookmarksList = Array.isArray(data) ? data : data.bookmarks || [];
      const foldersList = !Array.isArray(data) && Array.isArray(data.folders) ? data.folders : [];

      const folderNameById = new Map<string, string>();
      const seenFolderNames = new Set<string>();
      for (const f of foldersList) {
        if (
          f &&
          typeof f.id === "string" &&
          typeof f.name === "string" &&
          f.id !== "__UNSORTED__" &&
          !f.id.startsWith("fld_unsorted_")
        ) {
          const cleanName = f.name.trim();
          if (cleanName) {
            folderNameById.set(f.id, cleanName);
            if (!seenFolderNames.has(cleanName.toLowerCase())) {
              seenFolderNames.add(cleanName.toLowerCase());
              folderNamesToEnsure.push(cleanName);
            }
          }
        }
      }

      for (const b of bookmarksList) {
        if (!b?.url) continue;
        try {
          const { url, canonicalUrl, domain } = normalizeUrl(b.url);
          const resolvedFolderName =
            typeof b.folderName === "string" && b.folderName.trim()
              ? b.folderName.trim()
              : typeof b.folderId === "string"
              ? folderNameById.get(b.folderId) || null
              : null;

          batchItems.push({
            url,
            canonicalUrl,
            title: b.title || domain,
            description: b.description,
            domain,
            iconUrl: b.iconUrl,
            folderId: b.folderId || null,
            folderName: resolvedFolderName,
            isFavorite: Boolean(b.isFavorite),
            tagNames: Array.isArray(b.tags)
              ? b.tags.map((t: string | { name: string }) =>
                  typeof t === "string" ? t : t.name
                )
              : [],
          });
        } catch {
          continue;
        }
      }
    } else if (filename.endsWith(".csv") || text.toLowerCase().startsWith("title,url")) {
      const items = parseCsv(text);
      for (const item of items) {
        try {
          const { url, canonicalUrl, domain } = normalizeUrl(item.url);
          batchItems.push({
            url,
            canonicalUrl,
            title: item.title || domain,
            domain,
            folderName: item.folderName || null,
            isFavorite: Boolean(item.isFavorite),
            tagNames: item.tags || [],
          });
        } catch {
          continue;
        }
      }
    } else {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported file format. Please upload HTML bookmarks, JSON, or CSV.",
        },
        { status: 400 }
      );
    }

    const { importedCount, createdFoldersCount } = await getRepository().importBatch(
      user.id,
      batchItems,
      folderNamesToEnsure
    );

    return NextResponse.json({
      success: true,
      importedCount,
      createdFoldersCount,
      message: `Successfully imported ${importedCount} bookmarks into Markly.`,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/import failed", { error });
    return NextResponse.json({ success: false, error: "Failed to parse import file" }, { status: 500 });
  }
}
