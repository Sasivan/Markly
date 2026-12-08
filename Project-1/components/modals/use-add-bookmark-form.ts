"use client";

import * as React from "react";
import { apiRequest, bookmarksApi, foldersApi } from "@/lib/api";
import { CONFETTI_COLORS, DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import type { Folder, BookmarkWithDetails } from "@/server/db/schema";
import { useAuth } from "@/components/auth/auth-context";
import { getSavedRoutingRules, matchFolderRule } from "@/components/folders/folder-routing-modal";
import type { ScrapedMetadataPreview } from "@/components/modals/add-bookmark-sections";
import {
  getAiRequestHeaders,
  getDailyAiQuota,
  incrementDailyAiUsage,
  type DailyAiQuota,
} from "@/lib/ai-config";
import { clientLog } from "@/lib/logger";
import confetti from "canvas-confetti";

interface ScrapeApiResponse {
  success?: boolean;
  isDuplicate?: boolean;
  existingBookmark?: BookmarkWithDetails;
  folderName?: string;
  bookmark?: BookmarkWithDetails;
  metadata?: ScrapedMetadataPreview;
  error?: string;
}

interface UseAddBookmarkFormArgs {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: Folder[];
  initialUrl: string;
  defaultFolderId: string | null;
  onBookmarkAdded?: (bookmark: BookmarkWithDetails) => void;
  onFolderCreated?: (folder: Folder) => void;
}

export function useAddBookmarkForm({
  open,
  onOpenChange,
  folders,
  initialUrl,
  defaultFolderId,
  onBookmarkAdded,
  onFolderCreated,
}: UseAddBookmarkFormArgs) {
  const { user } = useAuth();

  const [url, setUrl] = React.useState(initialUrl);
  const [selectedFolderId, setSelectedFolderId] = React.useState<string>(defaultFolderId || "");
  const [isFavorite, setIsFavorite] = React.useState(false);
  const [bookmarkStatus, setBookmarkStatus] = React.useState<"alive" | "pending" | "archived">("alive");
  const [tagsInput, setTagsInput] = React.useState("");
  const [aiQuota, setAiQuota] = React.useState<DailyAiQuota>(() => getDailyAiQuota(user?.id));
  const [customTitle, setCustomTitle] = React.useState("");
  const [customDescription, setCustomDescription] = React.useState("");
  const [showMoreOptions, setShowMoreOptions] = React.useState(false);
  const [routingModalOpen, setRoutingModalOpen] = React.useState(false);
  const [autoRoutedMessage, setAutoRoutedMessage] = React.useState<string | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [newFolderParentId, setNewFolderParentId] = React.useState<string>("");
  const [folderSubmitting, setFolderSubmitting] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [scrapedData, setScrapedData] = React.useState<ScrapedMetadataPreview | null>(null);
  const [duplicateWarning, setDuplicateWarning] = React.useState<{
    existingBookmark: BookmarkWithDetails;
    folderName: string;
  } | null>(null);

  React.useEffect(() => {
    if (open) {
      setAiQuota(getDailyAiQuota(user?.id));
      if (defaultFolderId) setSelectedFolderId(defaultFolderId);
    } else {
      setUrl("");
      setError(null);
      setScrapedData(null);
      setDuplicateWarning(null);
      setLoading(false);
      setIsFavorite(false);
      setBookmarkStatus("alive");
      setTagsInput("");
      setCustomTitle("");
      setCustomDescription("");
      setShowMoreOptions(false);
      setIsCreatingFolder(false);
      setNewFolderName("");
      setNewFolderParentId("");
      setAutoRoutedMessage(null);
    }
  }, [open, user?.id, defaultFolderId]);

  React.useEffect(() => {
    const trimmed = url.trim();
    if (!trimmed || (!trimmed.includes(".") && !trimmed.startsWith("http"))) {
      setDuplicateWarning(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const d = await bookmarksApi.checkDuplicate(trimmed);
        if (d.success && d.exists && d.bookmark) {
          const existing = d.bookmark as BookmarkWithDetails;
          const folderObj = folders.find((f) => f.id === existing.folderId);
          setDuplicateWarning({
            existingBookmark: existing,
            folderName: folderObj ? folderObj.name : "Unsorted (Inbox)",
          });
        } else {
          setDuplicateWarning(null);
        }
      } catch {}
    }, 350);

    return () => clearTimeout(timer);
  }, [url, folders]);

  React.useEffect(() => {
    if (!url.trim()) {
      setAutoRoutedMessage(null);
      return;
    }
    const rules = getSavedRoutingRules();
    const matched = matchFolderRule(url, customTitle || scrapedData?.title || "", rules);
    if (matched && folders.some((f) => f.id === matched.folderId)) {
      setSelectedFolderId(matched.folderId);
      const targetName = folders.find((f) => f.id === matched.folderId)?.name || "Folder";
      setAutoRoutedMessage(`Auto-routed to "${targetName}" (${matched.pattern})`);
    }
  }, [url, scrapedData?.title, customTitle, folders]);

  const handleCreateFolderInline = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const folderName = newFolderName.trim();
    if (!folderName) return;

    setFolderSubmitting(true);
    const tempFolderId = `fld_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const optimisticFolder: Folder = {
      id: tempFolderId,
      name: folderName,
      parentId: newFolderParentId || null,
      icon: "folder",
      color: DEFAULT_FOLDER_COLOR,
      position: folders.length,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      userId: user?.id || "",
    };

    setSelectedFolderId(tempFolderId);
    setIsCreatingFolder(false);
    setNewFolderName("");
    setNewFolderParentId("");
    setFolderSubmitting(false);
    onFolderCreated?.(optimisticFolder);

    try {
      foldersApi
        .create({
          id: tempFolderId,
          name: folderName,
          parentId: optimisticFolder.parentId,
          icon: "folder",
          color: DEFAULT_FOLDER_COLOR,
        })
        .catch((err) => {
          clientLog.warn("Background folder save warning", err);
        });
    } catch {}
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) setUrl(text.trim());
    } catch {}
  };

  const handleAddTagChip = (tag: string) => {
    const current = tagsInput
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (!current.includes(tag)) {
      setTagsInput(current.length > 0 ? `${tagsInput.trim()}, ${tag}` : tag);
    }
  };

  const domainTagSuggestion = React.useMemo(() => {
    try {
      if (!url.trim()) return null;
      const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);
      const parts = parsed.hostname.replace(/^www\./, "").split(".");
      return parts[0]?.length > 2 ? parts[0].toLowerCase() : null;
    } catch {
      return null;
    }
  }, [url]);

  const handleScrape = React.useCallback(
    async (urlToScrape: string, force: boolean = false) => {
      let trimmed = urlToScrape.trim();
      if (!trimmed) {
        setError("Please enter a valid link");
        return;
      }
      if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
        trimmed = "https://" + trimmed;
      }

      setLoading(true);
      setError(null);
      setDuplicateWarning(null);

      try {
        const parsedTags = tagsInput
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

        if (!user) {
          let domain = "example.com";
          try {
            domain = new URL(trimmed).hostname.replace(/^www\./, "");
          } catch {}

          const guestBookmark: BookmarkWithDetails = {
            id: `bm_guest_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            userId: "guest",
            folderId: selectedFolderId || null,
            url: trimmed,
            canonicalUrl: trimmed,
            title: customTitle.trim() || domain,
            description: customDescription.trim() || "",
            iconUrl: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
            imageUrl: null,
            domain,
            isFavorite,
            isArchived: bookmarkStatus === "archived",
            status: bookmarkStatus === "archived" ? "alive" : (bookmarkStatus as "alive" | "dead" | "pending"),
            visitCount: 0,
            lastVisitedAt: null,
            lastClickedAt: null,
            searchText: `${customTitle.trim()} ${customDescription.trim()} ${domain}`.toLowerCase(),
            createdAt: Date.now(),
            notes: null,
            cachedContent: null,
            tags: parsedTags.map((name) => ({
              id: `tag_${name}`,
              name,
              userId: "guest",
              color: DEFAULT_FOLDER_COLOR,
              createdAt: Date.now(),
            })),
          };

          try {
            confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 }, colors: CONFETTI_COLORS });
          } catch {}

          onBookmarkAdded?.(guestBookmark);
          setLoading(false);
          setTimeout(() => onOpenChange(false), 400);
          return;
        }

        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (aiQuota.hasCustomKey || !aiQuota.isQuotaExceeded) {
          Object.assign(headers, getAiRequestHeaders(user?.id));
        }

        const data = await apiRequest<ScrapeApiResponse>("/api/scrape", {
          method: "POST",
          headers,
          signal: AbortSignal.timeout(4500),
          body: {
            url: trimmed,
            folderId: selectedFolderId || null,
            isFavorite,
            isArchived: bookmarkStatus === "archived",
            status: bookmarkStatus,
            tagNames: parsedTags,
            saveImmediately: true,
            forceDuplicate: force,
            customTitle: customTitle.trim() || undefined,
            customDescription: customDescription.trim() || undefined,
          },
        });

        if (data.isDuplicate && data.existingBookmark) {
          setDuplicateWarning({
            existingBookmark: data.existingBookmark,
            folderName: data.folderName || "Unsorted",
          });
          setLoading(false);
          return;
        }

        let finalBookmark = data.bookmark;
        if (!data.success || !finalBookmark) {
          const fbData = await bookmarksApi.create({
            url: trimmed,
            title: customTitle.trim() || undefined,
            description: customDescription.trim() || undefined,
            folderId: selectedFolderId || null,
            isFavorite,
            isArchived: bookmarkStatus === "archived",
            status: bookmarkStatus,
            tagNames: parsedTags,
          });
          if (fbData.success && fbData.bookmark) {
            finalBookmark = fbData.bookmark;
          } else {
            throw new Error(data.error || "Could not save bookmark.");
          }
        }

        setScrapedData(
          data.metadata || {
            title: finalBookmark.title,
            domain: finalBookmark.domain,
            description: finalBookmark.description || "",
            iconUrl:
              finalBookmark.iconUrl ||
              `https://www.google.com/s2/favicons?domain=${finalBookmark.domain}&sz=64`,
          }
        );

        try {
          confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 }, colors: CONFETTI_COLORS });
        } catch {}

        if (!aiQuota.hasCustomKey && !aiQuota.isQuotaExceeded) {
          setAiQuota(incrementDailyAiUsage(user?.id));
        }

        if (finalBookmark) onBookmarkAdded?.(finalBookmark);
        setLoading(false);
        setTimeout(() => onOpenChange(false), 500);
      } catch (err: unknown) {
        clientLog.warn("Scrape error, falling back", err);
        try {
          let domain = "example.com";
          try {
            domain = new URL(trimmed).hostname.replace(/^www\./, "");
          } catch {}

          const parsedTags = tagsInput
            .split(",")
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);

          const fbData = await bookmarksApi.create({
            url: trimmed,
            title: customTitle.trim() || domain,
            description: customDescription.trim() || "",
            folderId: selectedFolderId || null,
            isFavorite,
            isArchived: bookmarkStatus === "archived",
            status: bookmarkStatus,
            tagNames: parsedTags,
          });
          if (fbData.success && fbData.bookmark) {
            onBookmarkAdded?.(fbData.bookmark as BookmarkWithDetails);
            setLoading(false);
            onOpenChange(false);
            return;
          }
        } catch {}

        setError(err instanceof Error ? err.message : "Failed to save bookmark. Please try again.");
        setLoading(false);
      }
    },
    [
      aiQuota.hasCustomKey,
      aiQuota.isQuotaExceeded,
      bookmarkStatus,
      customDescription,
      customTitle,
      isFavorite,
      onBookmarkAdded,
      onOpenChange,
      selectedFolderId,
      tagsInput,
      user,
    ]
  );

  React.useEffect(() => {
    if (
      initialUrl &&
      typeof initialUrl === "string" &&
      initialUrl.trim() &&
      (initialUrl.includes(".") || initialUrl.startsWith("http"))
    ) {
      const clean = initialUrl.trim();
      setUrl(clean);
      handleScrape(clean, false);
    }
  }, [initialUrl, handleScrape]);

  return {
    url,
    setUrl,
    selectedFolderId,
    setSelectedFolderId,
    isFavorite,
    setIsFavorite,
    bookmarkStatus,
    setBookmarkStatus,
    tagsInput,
    setTagsInput,
    aiQuota,
    customTitle,
    setCustomTitle,
    customDescription,
    setCustomDescription,
    showMoreOptions,
    setShowMoreOptions,
    routingModalOpen,
    setRoutingModalOpen,
    autoRoutedMessage,
    isCreatingFolder,
    setIsCreatingFolder,
    newFolderName,
    setNewFolderName,
    newFolderParentId,
    setNewFolderParentId,
    folderSubmitting,
    loading,
    error,
    scrapedData,
    duplicateWarning,
    domainTagSuggestion,
    handleCreateFolderInline,
    handlePasteClipboard,
    handleAddTagChip,
    handleScrape,
  };
}
