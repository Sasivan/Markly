"use client";

import * as React from "react";
import {
  Mail,
  CheckCircle2,
  Edit2,
  Link as LinkIcon,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GOOGLE_LOGO_COLORS } from "@/lib/theme/palettes";
import type { UsernameCheckState } from "./use-profile-state";

interface ProfileAuthMethodsCardProps {
  email?: string;
  username: string;
  onUsernameChange: (value: string) => void;
  isEditingUsername: boolean;
  onToggleEditingUsername: () => void;
  isSavingUsername: boolean;
  usernameCheck: UsernameCheckState;
  onSaveUsername: () => void;
  showPasswordForm: boolean;
  onTogglePasswordForm: () => void;
  onCancelPasswordForm: () => void;
  newPassword: string;
  onNewPasswordChange: (value: string) => void;
  confirmPassword: string;
  onConfirmPasswordChange: (value: string) => void;
  showPasswordText: boolean;
  onTogglePasswordText: () => void;
  isSettingPassword: boolean;
  onSubmitPassword: (e: React.FormEvent) => void;
  isGoogleLinked: boolean;
  isGithubLinked: boolean;
  onLinkIdentity: (provider: "google" | "github") => void;
}

export function ProfileAuthMethodsCard({
  email,
  username,
  onUsernameChange,
  isEditingUsername,
  onToggleEditingUsername,
  isSavingUsername,
  usernameCheck,
  onSaveUsername,
  showPasswordForm,
  onTogglePasswordForm,
  onCancelPasswordForm,
  newPassword,
  onNewPasswordChange,
  confirmPassword,
  onConfirmPasswordChange,
  showPasswordText,
  onTogglePasswordText,
  isSettingPassword,
  onSubmitPassword,
  isGoogleLinked,
  isGithubLinked,
  onLinkIdentity,
}: ProfileAuthMethodsCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <LinkIcon className="h-4 w-4 text-primary" />
          <span>Connected Sign-in Methods & Password</span>
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Log in via Google, GitHub, or Email & Password interchangeably for this account.
        </p>
      </div>

      <div className="space-y-3">
        {/* Unique Username Row */}
        <div className="p-3.5 rounded-md border border-border bg-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-md bg-secondary flex items-center justify-center text-foreground font-medium font-mono text-sm border border-border">
                @
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Unique Markly Username</div>
                <div className="text-xs text-muted-foreground font-mono">
                  {username ? `@${username}` : "No username set yet"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleEditingUsername}
                className="text-xs h-7 px-2.5 cursor-pointer border-border hover:bg-secondary"
              >
                <Edit2 className="h-3 w-3 mr-1 text-muted-foreground" />
                <span>{isEditingUsername ? "Cancel" : username ? "Change Username" : "Create Username"}</span>
              </Button>
            </div>
          </div>

          {isEditingUsername && (
            <div className="mt-2 pt-3 border-t border-border space-y-2.5">
              <p className="text-xs text-muted-foreground">
                Choose a unique username. Every username is unique and allows you to log in interchangeably with your email and password.
              </p>
              <div className="space-y-1.5 max-w-md">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono font-medium text-muted-foreground">@</span>
                    <Input
                      type="text"
                      value={username}
                      onChange={(e) => onUsernameChange(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                      placeholder="your_unique_username"
                      className={`pl-7 pr-8 h-8 text-xs font-mono transition-colors ${
                        usernameCheck.state === "available"
                          ? "border-emerald-500 focus-visible:ring-emerald-500/30"
                          : usernameCheck.state === "unavailable"
                          ? "border-rose-500 focus-visible:ring-rose-500/30"
                          : ""
                      }`}
                    />
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      {usernameCheck.state === "checking" && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                      )}
                      {(usernameCheck.state === "available" || usernameCheck.state === "unchanged") && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      )}
                      {usernameCheck.state === "unavailable" && (
                        <XCircle className="h-3.5 w-3.5 text-rose-500" />
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    disabled={
                      isSavingUsername ||
                      !username.trim() ||
                      usernameCheck.state === "unavailable" ||
                      usernameCheck.state === "checking"
                    }
                    onClick={onSaveUsername}
                    className="text-xs h-8 px-3 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                  >
                    {isSavingUsername ? "Saving..." : "Save Username"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={onToggleEditingUsername}
                    className="text-xs h-8 px-2.5 cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </Button>
                </div>

                {usernameCheck.message && (
                  <div
                    className={`flex items-center gap-1.5 text-xs font-mono pt-0.5 ${
                      usernameCheck.state === "available" || usernameCheck.state === "unchanged"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : usernameCheck.state === "unavailable"
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-primary"
                    }`}
                  >
                    {usernameCheck.state === "checking" && (
                      <Loader2 className="h-3 w-3 animate-spin flex-shrink-0" />
                    )}
                    {(usernameCheck.state === "available" || usernameCheck.state === "unchanged") && (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500 flex-shrink-0" />
                    )}
                    {usernameCheck.state === "unavailable" && (
                      <XCircle className="h-3 w-3 text-rose-500 flex-shrink-0" />
                    )}
                    <span className="truncate">{usernameCheck.message}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Email & Password Row */}
        <div className="p-3.5 rounded-md border border-border bg-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-md bg-secondary flex items-center justify-center text-foreground border border-border">
                <Mail className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Email & Password</div>
                <div className="text-xs text-muted-foreground font-mono">{email}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-secondary text-foreground text-xs font-mono font-medium border border-border">
                <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                <span>Active</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onTogglePasswordForm}
                className="text-xs h-7 px-2.5 cursor-pointer border-border hover:bg-secondary"
              >
                <Lock className="h-3 w-3 mr-1 text-muted-foreground" />
                <span>{showPasswordForm ? "Close" : "Set / Change Password"}</span>
              </Button>
            </div>
          </div>

          {showPasswordForm && (
            <form onSubmit={onSubmitPassword} className="mt-2 pt-3 border-t border-border space-y-3">
              <p className="text-xs text-muted-foreground">
                Set an email password. Once set, you can sign in using either Google/GitHub or this password.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    New Password (min 6 characters)
                  </label>
                  <div className="relative">
                    <Input
                      type={showPasswordText ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => onNewPasswordChange(e.target.value)}
                      placeholder="••••••••"
                      className="h-8 text-xs pr-8 font-mono"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={onTogglePasswordText}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPasswordText ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Confirm New Password</label>
                  <Input
                    type={showPasswordText ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => onConfirmPasswordChange(e.target.value)}
                    placeholder="••••••••"
                    className="h-8 text-xs font-mono"
                    required
                    minLength={6}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onCancelPasswordForm}
                  className="text-xs h-7 px-2.5 cursor-pointer text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSettingPassword || !newPassword || newPassword !== confirmPassword}
                  className="text-xs h-7 px-3 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                >
                  {isSettingPassword ? "Saving Password..." : "Update Password"}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Google OAuth Row */}
        <div className="p-3.5 rounded-md border border-border bg-card flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-md bg-secondary border border-border flex items-center justify-center">
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path
                  fill={GOOGLE_LOGO_COLORS.blue}
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill={GOOGLE_LOGO_COLORS.green}
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill={GOOGLE_LOGO_COLORS.yellow}
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill={GOOGLE_LOGO_COLORS.red}
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground">Google Account</div>
              <div className="text-xs text-muted-foreground font-mono">
                {isGoogleLinked ? "Connected with Google" : "Not connected yet"}
              </div>
            </div>
          </div>

          {isGoogleLinked ? (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-secondary text-foreground text-xs font-mono font-medium border border-border">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              <span>Linked</span>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onLinkIdentity("google")}
              className="text-xs h-7 px-3 cursor-pointer border-border hover:bg-secondary"
            >
              <span>Link Google</span>
            </Button>
          )}
        </div>

        {/* GitHub OAuth Row */}
        <div className="p-3.5 rounded-md border border-border bg-card flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-md bg-secondary text-foreground flex items-center justify-center border border-border">
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground">GitHub Account</div>
              <div className="text-xs text-muted-foreground font-mono">
                {isGithubLinked ? "Connected with GitHub" : "Not connected yet"}
              </div>
            </div>
          </div>

          {isGithubLinked ? (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-secondary text-foreground text-xs font-mono font-medium border border-border">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              <span>Linked</span>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onLinkIdentity("github")}
              className="text-xs h-7 px-3 cursor-pointer border-border hover:bg-secondary"
            >
              <span>Link GitHub</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
