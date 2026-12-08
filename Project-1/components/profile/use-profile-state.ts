"use client";

import * as React from "react";
import { z } from "zod";
import { apiRequest, authApi, profileApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import { getDailyAiQuota, type DailyAiQuota } from "@/lib/ai-config";
import {
  STORAGE_KEYS,
  getStorageJSON,
  setStorageJSON,
  setStorageString,
} from "@/lib/storage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-context";

const GuestProfileSchema = z.object({
  displayName: z.string().optional(),
  username: z.string().optional(),
  dob: z.string().optional(),
  bio: z.string().optional(),
  location: z.string().optional(),
  avatarUrl: z.string().optional(),
});

const DEFAULT_GUEST_AVATAR = "https://api.dicebear.com/7.x/bottts/svg?seed=markly_guest";
const DEFAULT_GUEST_BIO = "Exploring Markly in offline local mode.";

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export interface UsernameCheckState {
  state: "idle" | "checking" | "available" | "unavailable" | "unchanged";
  message?: string;
}

export interface ProfileStatusMessage {
  type: "success" | "error";
  text: string;
}

export function useProfileState(onRefreshData?: () => void) {
  const { user, signOut, openAuthModal, isLoading } = useAuth();
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);

  const [displayName, setDisplayName] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [isEditingUsername, setIsEditingUsername] = React.useState(false);
  const [isSavingUsername, setIsSavingUsername] = React.useState(false);
  const [usernameCheck, setUsernameCheck] = React.useState<UsernameCheckState>({ state: "idle" });

  const [dob, setDob] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [avatarUrl, setAvatarUrl] = React.useState("");
  const [isAvatarModalOpen, setIsAvatarModalOpen] = React.useState(false);

  const [isEditingDetails, setIsEditingDetails] = React.useState(false);
  const [isSavingDetails, setIsSavingDetails] = React.useState(false);
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [isExportingAccount, setIsExportingAccount] = React.useState(false);
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] = React.useState(false);

  const [aiQuota, setAiQuota] = React.useState<DailyAiQuota>(() => getDailyAiQuota(user?.id));

  React.useEffect(() => {
    const syncQuota = () => {
      setAiQuota(getDailyAiQuota(user?.id));
    };
    syncQuota();
    window.addEventListener("markly-ai-quota-updated", syncQuota);
    window.addEventListener("storage", syncQuota);
    return () => {
      window.removeEventListener("markly-ai-quota-updated", syncQuota);
      window.removeEventListener("storage", syncQuota);
    };
  }, [user?.id]);

  const defaultAvatar = React.useMemo(() => {
    if (user) {
      return `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.email || user.id)}`;
    }
    return DEFAULT_GUEST_AVATAR;
  }, [user]);

  const [showPasswordForm, setShowPasswordForm] = React.useState(false);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPasswordText, setShowPasswordText] = React.useState(false);
  const [isSettingPassword, setIsSettingPassword] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<ProfileStatusMessage | null>(null);

  // Sync state with authenticated user metadata or guest browser storage
  React.useEffect(() => {
    if (user) {
      const name =
        user.user_metadata?.display_name ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Markly User";

      const pic =
        user.user_metadata?.avatar_url ||
        user.user_metadata?.picture ||
        `https://api.dicebear.com/7.x/bottts/svg?seed=${user.email || user.id}`;

      setDisplayName(name);
      setAvatarUrl(pic);
      setDob(user.user_metadata?.dob || "");
      setBio(user.user_metadata?.bio || "");
      setLocation(user.user_metadata?.location || "");
      setUsername(user.user_metadata?.username || user.user_metadata?.preferred_username || "");
    } else if (typeof window !== "undefined") {
      const parsed = getStorageJSON(STORAGE_KEYS.guestProfile, {}, GuestProfileSchema);
      setDisplayName(parsed.displayName || "Guest Explorer");
      setDob(parsed.dob || "");
      setBio(parsed.bio || DEFAULT_GUEST_BIO);
      setLocation(parsed.location || "");
      setAvatarUrl(parsed.avatarUrl || DEFAULT_GUEST_AVATAR);
    }
  }, [user]);

  // Real-time debounce check for unique username
  React.useEffect(() => {
    if (!isEditingUsername) {
      setUsernameCheck({ state: "idle" });
      return;
    }

    const clean = username.trim().toLowerCase();
    const currentUsername = String(user?.user_metadata?.username || "").trim().toLowerCase();

    if (!clean) {
      setUsernameCheck({ state: "idle" });
      return;
    }

    if (currentUsername && clean === currentUsername) {
      setUsernameCheck({ state: "unchanged", message: "This is your current username." });
      return;
    }

    if (clean.length < 3) {
      setUsernameCheck({ state: "unavailable", message: "Username must be at least 3 characters." });
      return;
    }

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(clean)) {
      setUsernameCheck({
        state: "unavailable",
        message: "Only letters, numbers, underscores, dots, or hyphens.",
      });
      return;
    }

    setUsernameCheck({ state: "checking", message: "Verifying uniqueness..." });
    const timer = setTimeout(async () => {
      try {
        const uId = user?.id || "";
        const data = await apiRequest<{ available: boolean; error?: string }>(
          `/api/auth/check-username?username=${encodeURIComponent(clean)}${uId ? `&userId=${encodeURIComponent(uId)}` : ""}`
        );
        if (data.available) {
          setUsernameCheck({ state: "available", message: `@${clean} is available!` });
        } else {
          setUsernameCheck({
            state: "unavailable",
            message: data.error || "Username is already taken.",
          });
        }
      } catch {
        setUsernameCheck({ state: "idle" });
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [username, isEditingUsername, isEditingDetails, user]);

  const handleApplyAvatar = async (newUrl: string) => {
    setAvatarUrl(newUrl);
    try {
      if (user) {
        await supabase.auth.updateUser({
          data: { avatar_url: newUrl, picture: newUrl },
        });
      }
      profileApi.update({ displayName, avatarUrl: newUrl }).catch(() => {});

      if (typeof window !== "undefined") {
        setStorageString(STORAGE_KEYS.userAvatar, newUrl);
        window.dispatchEvent(new CustomEvent("markly-avatar-updated", { detail: { avatarUrl: newUrl } }));
      }

      setStatusMessage({ type: "success", text: "Avatar updated successfully!" });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      clientLog.warn("Avatar apply notice:", err);
    }
  };

  const handleSaveProfile = async () => {
    if (!displayName.trim()) return;

    setIsSavingDetails(true);
    setStatusMessage(null);

    try {
      if (user) {
        const { error } = await supabase.auth.updateUser({
          data: {
            display_name: displayName.trim(),
            full_name: displayName.trim(),
            dob: dob.trim(),
            bio: bio.trim(),
            location: location.trim(),
            avatar_url: avatarUrl.trim(),
          },
        });
        if (error) throw error;

        profileApi
          .update({
            displayName: displayName.trim(),
            avatarUrl: avatarUrl.trim() || undefined,
          })
          .catch(() => {});
      } else if (typeof window !== "undefined") {
        setStorageJSON(STORAGE_KEYS.guestProfile, {
          displayName: displayName.trim(),
          username: username.trim().toLowerCase(),
          dob: dob.trim(),
          bio: bio.trim(),
          location: location.trim(),
          avatarUrl: avatarUrl.trim(),
        });
      }

      setIsEditingDetails(false);
      setStatusMessage({ type: "success", text: "Profile details updated successfully!" });
      setTimeout(() => setStatusMessage(null), 3500);
    } catch (err) {
      setStatusMessage({ type: "error", text: getErrorMessage(err, "Failed to update profile") });
    } finally {
      setIsSavingDetails(false);
    }
  };

  const handleSaveUsername = async () => {
    if (!user || !username.trim()) return;
    const clean = username.trim().toLowerCase();
    const currentUsername = String(user?.user_metadata?.username || "").trim().toLowerCase();

    if (currentUsername && clean === currentUsername) {
      setIsEditingUsername(false);
      return;
    }

    if (usernameCheck.state === "unavailable") {
      setStatusMessage({
        type: "error",
        text: usernameCheck.message || "Please choose an available username.",
      });
      return;
    }

    if (usernameCheck.state === "checking") {
      setStatusMessage({
        type: "error",
        text: "Please wait while we verify username uniqueness.",
      });
      return;
    }

    setIsSavingUsername(true);
    setStatusMessage(null);

    try {
      const { error } = await supabase.auth.updateUser({ data: { username: clean } });
      if (error) throw error;

      profileApi
        .update({
          displayName: displayName.trim(),
          avatarUrl: avatarUrl.trim() || undefined,
        })
        .catch(() => {});

      setIsEditingUsername(false);
      setStatusMessage({
        type: "success",
        text: `Username set to @${clean}! You can now log in using @${clean} or your email.`,
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err) {
      setStatusMessage({ type: "error", text: getErrorMessage(err, "Failed to update username") });
    } finally {
      setIsSavingUsername(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setStatusMessage({ type: "error", text: "Password must be at least 6 characters long." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMessage({ type: "error", text: "Passwords do not match." });
      return;
    }

    if (!user?.id) {
      setStatusMessage({
        type: "error",
        text: "Please sign in to set or change your account password.",
      });
      return;
    }

    setIsSettingPassword(true);
    setStatusMessage(null);

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      setStatusMessage({
        type: "success",
        text: "Account password updated successfully! You can now log in using either your username & password or Google/GitHub.",
      });
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);
      setTimeout(() => setStatusMessage(null), 5000);
    } catch (err) {
      setStatusMessage({ type: "error", text: getErrorMessage(err, "Failed to update password") });
    } finally {
      setIsSettingPassword(false);
    }
  };

  const handleLinkIdentity = async (provider: "google" | "github") => {
    setStatusMessage(null);
    try {
      const redirectTo = `${window.location.origin}/`;
      const { error } = await supabase.auth.linkIdentity({
        provider,
        options: { redirectTo },
      });

      if (error) {
        setStatusMessage({ type: "error", text: `Failed to link ${provider}: ${error.message}` });
      }
    } catch (err) {
      setStatusMessage({ type: "error", text: getErrorMessage(err, `Error linking ${provider}`) });
    }
  };

  const handleSyncNow = async () => {
    if (!user?.id) {
      setStatusMessage({
        type: "success",
        text: "Guest mode: your links and folders are safely stored in your local browser cache.",
      });
      return;
    }
    setIsSyncing(true);
    setStatusMessage(null);

    try {
      const data = await authApi.syncUser();
      if (data?.success) {
        setStatusMessage({
          type: "success",
          text: `Synced successfully! (${data.bookmarksCount || 0} bookmarks, ${data.foldersCount || 0} folders)`,
        });
        if (onRefreshData) onRefreshData();
      } else {
        throw new Error("Sync could not complete");
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: `Sync note: ${getErrorMessage(err, "Unknown sync error")}`,
      });
    } finally {
      setIsSyncing(false);
      setTimeout(() => setStatusMessage(null), 4500);
    }
  };

  const handleExportAccountData = async () => {
    if (!user?.id) return;
    setIsExportingAccount(true);
    try {
      const response = await fetch("/api/export?format=account", { cache: "no-store" });
      if (!response.ok) throw new Error("Failed to export account archive");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `markly-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatusMessage({ type: "success", text: "Account data export downloaded." });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: getErrorMessage(err, "Failed to export account archive."),
      });
    } finally {
      setIsExportingAccount(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user?.id) return;
    try {
      const res = await profileApi.deleteAccount();
      if (!res?.success) {
        throw new Error("Could not delete account.");
      }
      await signOut();
      if (typeof window !== "undefined") {
        window.location.href = "/";
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: getErrorMessage(err, "Failed to delete account."),
      });
    }
  };

  const appProviders = Array.isArray(user?.app_metadata?.providers)
    ? (user.app_metadata.providers as string[])
    : [];
  const providers: string[] =
    appProviders.length > 0
      ? appProviders
      : (user?.identities?.map((id) => id.provider).filter(Boolean) ?? []);

  const isGoogleLinked = providers.includes("google") || user?.app_metadata?.provider === "google";
  const isGithubLinked = providers.includes("github") || user?.app_metadata?.provider === "github";

  return {
    user,
    signOut,
    openAuthModal,
    isLoading,
    displayName,
    setDisplayName,
    username,
    setUsername,
    isEditingUsername,
    setIsEditingUsername,
    isSavingUsername,
    usernameCheck,
    dob,
    setDob,
    bio,
    setBio,
    location,
    setLocation,
    avatarUrl,
    defaultAvatar,
    isAvatarModalOpen,
    setIsAvatarModalOpen,
    isEditingDetails,
    setIsEditingDetails,
    isSavingDetails,
    isSyncing,
    isExportingAccount,
    isDeleteAccountModalOpen,
    setIsDeleteAccountModalOpen,
    aiQuota,
    showPasswordForm,
    setShowPasswordForm,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showPasswordText,
    setShowPasswordText,
    isSettingPassword,
    statusMessage,
    handleApplyAvatar,
    handleSaveProfile,
    handleSaveUsername,
    handleSetPassword,
    handleLinkIdentity,
    handleSyncNow,
    handleExportAccountData,
    handleDeleteAccount,
    isGoogleLinked,
    isGithubLinked,
  };
}
