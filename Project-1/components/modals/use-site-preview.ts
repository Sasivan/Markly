"use client";

import * as React from "react";
import { bookmarksApi } from "@/lib/api";
import type { BookmarkWithDetails } from "@/server/db/schema";
import type { CoverStyle, GitHubRepoInfo } from "./site-preview-cover";
import { STORAGE_KEYS, getStorageString, setStorageString } from "@/lib/storage";
import { clientLog } from "@/lib/logger";

export function useSitePreviewState(
  bookmark: BookmarkWithDetails | null,
  onMoveBookmark?: (bookmarkId: string, folderId: string | null) => void,
  onUpdateBookmark?: (updated: BookmarkWithDetails) => void
) {
  const [description, setDescription] = React.useState("");
  const [isEditingDescription, setIsEditingDescription] = React.useState(false);
  const [copiedUrl, setCopiedUrl] = React.useState(false);
  const [copiedNotes, setCopiedNotes] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveSuccess, setSaveSuccess] = React.useState(false);
  const [copyModalOpen, setCopyModalOpen] = React.useState(false);
  const [snapshotError, setSnapshotError] = React.useState(false);

  const [currentTags, setCurrentTags] = React.useState<string[]>([]);
  const [isAddingTag, setIsAddingTag] = React.useState(false);
  const [newTagInput, setNewTagInput] = React.useState("");
  const [folderSaving, setFolderSaving] = React.useState(false);
  const [tagsSaving, setTagsSaving] = React.useState(false);
  const [copiedFormat, setCopiedFormat] = React.useState<string | null>(null);

  const [activeModalTab, setActiveModalTab] = React.useState<"overview" | "notes">("overview");
  const [personalNotes, setPersonalNotes] = React.useState("");
  const [isEditingNotes, setIsEditingNotes] = React.useState(false);
  const [notesSaving, setNotesSaving] = React.useState(false);
  const [notesSuccess, setNotesSuccess] = React.useState(false);
  const [coverStyle, setCoverStyle] = React.useState<CoverStyle>("screenshot");
  const [isHealing, setIsHealing] = React.useState(false);
  const [healSuccess, setHealSuccess] = React.useState(false);

  React.useEffect(() => {
    if (bookmark?.id) {
      const stored = getStorageString(STORAGE_KEYS.coverPref(bookmark.id));
      if (stored === "gradient" || stored === "icon") setCoverStyle(stored);
      else setCoverStyle("screenshot");
    }
  }, [bookmark?.id]);

  const handleSetCoverStyle = (style: CoverStyle) => {
    setCoverStyle(style);
    if (style === "screenshot") setSnapshotError(false);
    if (bookmark?.id) {
      setStorageString(STORAGE_KEYS.coverPref(bookmark.id), style);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("markly-cover-updated", { detail: { id: bookmark.id, style } }));
      }
    }
  };

  React.useEffect(() => {
    if (bookmark) {
      setDescription(bookmark.description || "");
      setCurrentTags(bookmark.tags?.map((t) => (typeof t === "string" ? t : t.name)) || []);
      setIsEditingDescription(false);
      setSaveSuccess(false);
      setSnapshotError(false);
      setIsAddingTag(false);
      setNewTagInput("");
      setCopiedFormat(null);
      setPersonalNotes(bookmark.notes || "");
      setIsEditingNotes(false);
      setNotesSuccess(false);
      setHealSuccess(false);
      setActiveModalTab("overview");
    }
  }, [bookmark]);

  const videoEmbedUrl = React.useMemo(() => {
    if (!bookmark?.url) return null;
    try {
      const u = new URL(bookmark.url);
      if (u.hostname.includes("youtube.com") && u.searchParams.get("v")) {
        return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
      }
      if (u.hostname.includes("youtu.be")) {
        return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
      }
      if (u.hostname.includes("vimeo.com")) {
        const parts = u.pathname.split("/").filter(Boolean);
        const vid = parts[parts.length - 1];
        if (vid && /^\d+$/.test(vid)) return `https://player.vimeo.com/video/${vid}`;
      }
    } catch {}
    return null;
  }, [bookmark?.url]);

  const gitHubInfo = React.useMemo<GitHubRepoInfo | null>(() => {
    if (!bookmark?.url) return null;
    try {
      const u = new URL(bookmark.url);
      if (u.hostname === "github.com" || u.hostname.endsWith(".github.com")) {
        const parts = u.pathname.split("/").filter(Boolean);
        if (parts.length >= 2) {
          const [owner, repo] = parts;
          return {
            owner,
            repo,
            fullName: `${owner}/${repo}`,
            cloneUrl: `https://github.com/${owner}/${repo}.git`,
            isGist: u.hostname === "gist.github.com",
          };
        }
      }
    } catch {}
    return null;
  }, [bookmark?.url]);

  const handleSaveNotes = async () => {
    if (!bookmark) return;
    setNotesSaving(true);
    try {
      const data = await bookmarksApi.update(bookmark.id, { notes: personalNotes.trim() });
      if (data.success && data.bookmark) {
        setNotesSuccess(true);
        setIsEditingNotes(false);
        onUpdateBookmark?.(data.bookmark);
        setTimeout(() => setNotesSuccess(false), 3000);
      }
    } catch (e) {
      clientLog.warn("Failed to save notes", e);
    } finally {
      setNotesSaving(false);
    }
  };

  const handleHealWayback = async () => {
    if (!bookmark) return;
    setIsHealing(true);
    const waybackUrl = `https://web.archive.org/web/${bookmark.url}`;
    try {
      const data = await bookmarksApi.update(bookmark.id, {
        status: "alive",
        description: bookmark.description
          ? `${bookmark.description}\n\n[Wayback Archive Backup](${waybackUrl})`
          : `Archived snapshot available on Wayback Machine: ${waybackUrl}`,
      });
      if (data.success && data.bookmark) {
        setHealSuccess(true);
        onUpdateBookmark?.(data.bookmark);
        setTimeout(() => setHealSuccess(false), 3000);
      }
    } catch (e) {
      clientLog.warn("Wayback heal error", e);
    } finally {
      setIsHealing(false);
    }
    window.open(waybackUrl, "_blank");
  };

  const handleCopyNotes = () => {
    if (!description) return;
    navigator.clipboard.writeText(description);
    setCopiedNotes(true);
    setTimeout(() => setCopiedNotes(false), 2000);
  };

  const handleInlineFolderChange = async (newFolderId: string) => {
    if (!bookmark) return;
    const targetId = newFolderId || null;
    setFolderSaving(true);
    try {
      const data = await bookmarksApi.update(bookmark.id, { folderId: targetId });
      if (data.success && data.bookmark) {
        onUpdateBookmark?.(data.bookmark);
        onMoveBookmark?.(bookmark.id, targetId);
      }
    } catch (e) {
      clientLog.error("Failed to update folder", e);
    } finally {
      setFolderSaving(false);
    }
  };

  const handleSaveTags = async (tagsToSave: string[]) => {
    if (!bookmark) return;
    setTagsSaving(true);
    try {
      const data = await bookmarksApi.update(bookmark.id, { tagNames: tagsToSave });
      if (data.success && data.bookmark) {
        setCurrentTags(tagsToSave);
        onUpdateBookmark?.(data.bookmark);
      }
    } catch (e) {
      clientLog.error("Failed to update tags", e);
    } finally {
      setTagsSaving(false);
    }
  };

  const handleRemoveTag = (tagName: string) => {
    handleSaveTags(currentTags.filter((t) => t.toLowerCase() !== tagName.toLowerCase()));
  };

  const handleAddTag = (tagName: string) => {
    const trimmed = tagName.trim().replace(/^#/, "");
    if (!trimmed || currentTags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) return;
    handleSaveTags([...currentTags, trimmed]);
    setNewTagInput("");
    setIsAddingTag(false);
  };

  const handleCopyCitation = async (type: "url" | "markdown" | "html" | "bibtex") => {
    if (!bookmark) return;
    let text = bookmark.url;
    if (type === "markdown") text = `[${bookmark.title}](${bookmark.url})`;
    else if (type === "html") text = `<a href="${bookmark.url}">${bookmark.title}</a>`;
    else if (type === "bibtex") {
      const cleanKey = `${(bookmark.domain || "site").replace(/[^a-zA-Z0-9]/g, "")}_${bookmark.id.slice(0, 6)}`;
      text = `@misc{${cleanKey},\n  title = {{${bookmark.title}}},\n  howpublished = {\\url{${bookmark.url}}},\n  note = {Accessed on ${new Date().toISOString().slice(0, 10)}}\n}`;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedFormat(type);
      setTimeout(() => setCopiedFormat(null), 2000);
    } catch (e) {
      clientLog.error("Copy citation error", e);
    }
  };

  const handleSaveDescription = async () => {
    if (!bookmark) return;
    setIsSaving(true);
    try {
      const data = await bookmarksApi.update(bookmark.id, { description: description.trim() });
      if (data.success && data.bookmark) {
        setSaveSuccess(true);
        setIsEditingDescription(false);
        onUpdateBookmark?.(data.bookmark);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (e) {
      clientLog.warn("Failed to save description", e);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    description,
    setDescription,
    isEditingDescription,
    setIsEditingDescription,
    copiedUrl,
    setCopiedUrl,
    copiedNotes,
    isSaving,
    saveSuccess,
    copyModalOpen,
    setCopyModalOpen,
    snapshotError,
    setSnapshotError,
    currentTags,
    isAddingTag,
    setIsAddingTag,
    newTagInput,
    setNewTagInput,
    folderSaving,
    tagsSaving,
    copiedFormat,
    activeModalTab,
    setActiveModalTab,
    personalNotes,
    setPersonalNotes,
    isEditingNotes,
    setIsEditingNotes,
    notesSaving,
    notesSuccess,
    coverStyle,
    isHealing,
    healSuccess,
    videoEmbedUrl,
    gitHubInfo,
    handleSetCoverStyle,
    handleSaveNotes,
    handleHealWayback,
    handleCopyNotes,
    handleInlineFolderChange,
    handleRemoveTag,
    handleAddTag,
    handleCopyCitation,
    handleSaveDescription,
  };
}
