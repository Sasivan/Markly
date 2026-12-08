"use client";

import * as React from "react";
import {
  User,
  Mail,
  Shield,
  Key,
  CheckCircle2,
  LogOut,
  Sparkles,
  RefreshCw,
  Database,
  Calendar,
  LogIn,
  Camera,
  Download,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteModal } from "@/components/ui/confirm-delete-modal";
import { Skeleton } from "@/components/ui/skeleton";
import { DicebearAvatarModal } from "./dicebear-avatar-modal";
import { useProfileState } from "./use-profile-state";
import { ProfileDetailsCard } from "./profile-details-card";
import { ProfileAuthMethodsCard } from "./profile-auth-methods-card";

interface ProfileViewProps {
  totalBookmarks?: number;
  totalFolders?: number;
  onRefreshData?: () => void;
  onNavigateHome?: () => void;
  onOpenApiKeyModal?: () => void;
}

export function ProfileView({
  totalBookmarks = 0,
  totalFolders = 0,
  onRefreshData,
  onNavigateHome,
  onOpenApiKeyModal,
}: ProfileViewProps) {
  const s = useProfileState(onRefreshData);

  if (s.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-0 py-6">
        <div className="space-y-3 border-b border-border pb-5">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-7 w-64 max-w-full" />
          <Skeleton className="h-3 w-80 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-44 rounded-xl" />
      </div>
    );
  }

  const isGuest = !s.user;
  const createdDate = s.user?.created_at
    ? new Date(s.user.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Local Offline Storage";

  return (
    <div className="mk-fade-in mx-auto max-w-4xl space-y-5 pb-12">
      {/* Masthead */}
      <div className="flex items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-2">
          <div className="mk-eyebrow flex items-center gap-2">
            <User className="h-3 w-3" />
            <span>Account</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-foreground">Profile & settings</h1>
          <p className="mk-lede">
            Manage your profile details, linked sign-in methods and database sync.
          </p>
        </div>
        {onNavigateHome && (
          <Button variant="outline" size="sm" onClick={onNavigateHome} className="text-xs h-8 cursor-pointer">
            Back to Workspace
          </Button>
        )}
      </div>

      {/* Status banner */}
      {s.statusMessage && (
        <div
          className={`p-3 rounded-md border text-xs flex items-center gap-2.5 ${
            s.statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono"
              : "bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-300 font-mono"
          }`}
        >
          {s.statusMessage.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
          ) : (
            <Shield className="h-4 w-4 flex-shrink-0 text-rose-500" />
          )}
          <span className="font-medium">{s.statusMessage.text}</span>
        </div>
      )}

      {/* Main Profile Header Card */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <img
                src={s.avatarUrl}
                alt={s.displayName}
                className="h-16 w-16 rounded-full object-cover border border-border bg-secondary"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${s.displayName}`;
                }}
              />
              <button
                type="button"
                onClick={() => s.setIsAvatarModalOpen(true)}
                className="absolute inset-0 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-xs font-mono font-medium cursor-pointer"
                title="Change Avatar (DiceBear or Upload)"
              >
                <Camera className="h-4 w-4 mb-0.5" />
                <span>Change</span>
              </button>
              <span
                className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-background ${
                  isGuest ? "bg-amber-500" : "bg-emerald-500"
                }`}
                title={isGuest ? "Local Offline Mode" : "Online & Synced"}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-foreground">{s.displayName}</h2>
                {isGuest && (
                  <span className="px-2 py-0.5 rounded-sm text-xs font-mono bg-secondary text-muted-foreground border border-border">
                    Local Guest Mode
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1 font-mono">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{s.user?.email || "guest@local.device"}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1 font-mono">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{isGuest ? "Active Session" : `Joined ${createdDate}`}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => s.setIsAvatarModalOpen(true)}
                  className="text-xs text-primary hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  <Camera className="h-3 w-3" />
                  <span>Change Avatar</span>
                </button>
                {s.avatarUrl !== s.defaultAvatar && (
                  <>
                    <span className="text-muted-foreground text-xs">•</span>
                    <button
                      type="button"
                      onClick={() => s.handleApplyAvatar(s.defaultAvatar)}
                      className="text-xs text-destructive hover:underline flex items-center gap-1 cursor-pointer font-medium"
                      title="Reset avatar to default"
                    >
                      <span>Reset Avatar</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:self-center">
            <div className="px-3.5 py-1.5 rounded-md border border-border bg-card text-center">
              <div className="text-sm font-semibold font-mono text-foreground">{totalBookmarks}</div>
              <div className="text-xs text-muted-foreground font-mono">Bookmarks</div>
            </div>
            <div className="px-3.5 py-1.5 rounded-md border border-border bg-card text-center">
              <div className="text-sm font-semibold font-mono text-foreground">{totalFolders}</div>
              <div className="text-xs text-muted-foreground font-mono">Folders</div>
            </div>
          </div>
        </div>
      </div>

      {/* Guest Mode Invitation Banner */}
      {isGuest && (
        <div className="rounded-md border border-dashed border-border bg-card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>Connect Cloud Sync (Optional)</span>
            </div>
            <p className="text-xs text-muted-foreground max-w-lg">
              Sign in with Google, GitHub, or Email to back up your bookmarks to Supabase, sync across all your devices in real-time, and link multiple login providers.
            </p>
          </div>
          <Button onClick={() => s.openAuthModal("login")} className="text-xs h-8 px-4 cursor-pointer flex-shrink-0">
            <LogIn className="h-3.5 w-3.5 mr-1" />
            <span>Sign In or Sign Up</span>
          </Button>
        </div>
      )}

      {/* AI Daily Usage & Quota Card */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-secondary text-primary flex items-center justify-center flex-shrink-0 border border-border">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <span>AI Summary & Metadata Quota</span>
                <span className="px-2 py-0.5 rounded-sm text-xs font-mono font-medium bg-secondary text-foreground border border-border">
                  {s.aiQuota.hasCustomKey ? "Custom Key: Unlimited" : "Free Tier: 30 Credits / Day"}
                </span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {s.aiQuota.hasCustomKey
                  ? "Your personal Google Gemini API key is active. Site summaries and bookmark enrichment have unlimited usage."
                  : "Every user receives 30 free AI enrichment & summary credits per day. Resets daily at midnight UTC."}
              </p>
            </div>
          </div>

          {onOpenApiKeyModal && (
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenApiKeyModal}
              className="text-xs h-8 cursor-pointer gap-1.5 border-border hover:bg-secondary flex-shrink-0"
            >
              <Key className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{s.aiQuota.hasCustomKey ? "Change Gemini Key" : "Add Custom API Key"}</span>
            </Button>
          )}
        </div>

        <div className="p-3.5 rounded-md border border-border bg-card space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-muted-foreground">
              {s.aiQuota.hasCustomKey ? "Daily Usage Mode: Custom Gemini Key" : "Today's Usage:"}
            </span>
            <span className={s.aiQuota.isQuotaExceeded ? "text-amber-600 font-semibold" : "text-foreground"}>
              {s.aiQuota.hasCustomKey
                ? "Unlimited Requests (Personal Key Active)"
                : `${s.aiQuota.used} of ${s.aiQuota.limit} used (${s.aiQuota.remaining} remaining today)`}
            </span>
          </div>

          {!s.aiQuota.hasCustomKey && (
            <div className="w-full bg-secondary rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width,background-color] duration-300 ${
                  s.aiQuota.isQuotaExceeded ? "bg-amber-500" : "bg-primary"
                }`}
                style={{ width: `${Math.min(100, Math.round((s.aiQuota.used / s.aiQuota.limit) * 100))}%` }}
              />
            </div>
          )}

          <p className="text-xs font-mono text-muted-foreground pt-0.5">
            {s.aiQuota.isQuotaExceeded
              ? "Free daily limit reached for today. You can still save any bookmark normally; AI will resume tomorrow or immediately upon adding your own Gemini key."
              : "Bookmarks always save cleanly even if quota is reached. Enter your own free Gemini API key anytime for unlimited uses."}
          </p>
        </div>
      </div>

      <ProfileDetailsCard
        displayName={s.displayName}
        onDisplayNameChange={s.setDisplayName}
        dob={s.dob}
        onDobChange={s.setDob}
        location={s.location}
        onLocationChange={s.setLocation}
        bio={s.bio}
        onBioChange={s.setBio}
        isEditing={s.isEditingDetails}
        onSetEditing={s.setIsEditingDetails}
        isSaving={s.isSavingDetails}
        onSave={s.handleSaveProfile}
      />

      {!isGuest && (
        <ProfileAuthMethodsCard
          email={s.user?.email}
          username={s.username}
          onUsernameChange={s.setUsername}
          isEditingUsername={s.isEditingUsername}
          onToggleEditingUsername={() => s.setIsEditingUsername(!s.isEditingUsername)}
          isSavingUsername={s.isSavingUsername}
          usernameCheck={s.usernameCheck}
          onSaveUsername={s.handleSaveUsername}
          showPasswordForm={s.showPasswordForm}
          onTogglePasswordForm={() => s.setShowPasswordForm(!s.showPasswordForm)}
          onCancelPasswordForm={() => {
            s.setShowPasswordForm(false);
            s.setNewPassword("");
            s.setConfirmPassword("");
          }}
          newPassword={s.newPassword}
          onNewPasswordChange={s.setNewPassword}
          confirmPassword={s.confirmPassword}
          onConfirmPasswordChange={s.setConfirmPassword}
          showPasswordText={s.showPasswordText}
          onTogglePasswordText={() => s.setShowPasswordText(!s.showPasswordText)}
          isSettingPassword={s.isSettingPassword}
          onSubmitPassword={s.handleSetPassword}
          isGoogleLinked={s.isGoogleLinked}
          isGithubLinked={s.isGithubLinked}
          onLinkIdentity={s.handleLinkIdentity}
        />
      )}

      {/* Database & Realtime Sync Card */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              <span>Database & Cloud Sync</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isGuest
                ? "Operating in local SQLite cache. Connect Supabase to sync your data to the cloud."
                : "Your bookmarks and collections are mirrored to Supabase Postgres with offline caching."}
            </p>
          </div>
          {!isGuest ? (
            <Button
              size="sm"
              variant="outline"
              onClick={s.handleSyncNow}
              disabled={s.isSyncing}
              className="text-xs h-8 cursor-pointer gap-1.5 border-border hover:bg-secondary"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-muted-foreground ${s.isSyncing ? "animate-spin" : ""}`}
              />
              <span>{s.isSyncing ? "Syncing..." : "Sync Now"}</span>
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => s.openAuthModal("login")}
              className="text-xs h-8 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer gap-1.5"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In to Cloud</span>
            </Button>
          )}
        </div>
      </div>

      {/* Data Privacy, Export & Account Deletion (Only when logged in) */}
      {!isGuest && (
        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-foreground">Export My Data</div>
              <div className="text-xs text-muted-foreground font-mono">
                Download your profile, folders, bookmarks, smart collections, shares, recycle bin, and feedback as JSON.
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={s.isExportingAccount}
              onClick={s.handleExportAccountData}
              className="text-xs h-8 border-border hover:bg-secondary cursor-pointer gap-1.5 shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{s.isExportingAccount ? "Exporting..." : "Export My Data"}</span>
            </Button>
          </div>

          <div className="rounded-lg border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-foreground">Sign Out of Account</div>
              <div className="text-xs text-muted-foreground font-mono">
                End your 30-day session on this browser. Your bookmarks remain safely stored in Supabase.
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={s.signOut}
              className="text-xs h-8 border-border hover:bg-secondary cursor-pointer gap-1.5 shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </Button>
          </div>

          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-destructive">Delete Account</div>
              <div className="text-xs text-muted-foreground font-mono">
                Permanently remove your profile, folders, bookmarks, shares, smart collections, and recycle bin items.
              </div>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => s.setIsDeleteAccountModalOpen(true)}
              className="text-xs h-8 cursor-pointer gap-1.5 shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Account</span>
            </Button>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={s.isDeleteAccountModalOpen}
        onOpenChange={s.setIsDeleteAccountModalOpen}
        onConfirm={s.handleDeleteAccount}
        title="Delete your account?"
        description="This permanently erases your account, bookmarks, folders, shared links, recycle bin, and smart collections. This action cannot be undone."
        itemName={s.user?.email || "Account"}
      />

      <DicebearAvatarModal
        open={s.isAvatarModalOpen}
        onOpenChange={s.setIsAvatarModalOpen}
        currentAvatarUrl={s.avatarUrl}
        defaultAvatarUrl={s.defaultAvatar}
        onSelectAvatar={s.handleApplyAvatar}
      />
    </div>
  );
}
