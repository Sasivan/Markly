"use client";

import * as React from "react";
import { ApiError, feedbackApi } from "@/lib/api";
import { AlertCircle, CheckCircle2, Loader2, MessageCircle, MessageSquarePlus, RefreshCw, Search, Send, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageDescription, PageHeader, PageHeaderContent, PageTitle } from "@/components/ui/page-layout";
import { ConfirmDeleteModal } from "@/components/ui/confirm-delete-modal";
import { useAuth } from "@/components/auth/auth-context";
import { STORAGE_KEYS, setStorageString } from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import type { FeedbackWithReplies } from "@/server/db/schema";
import { FEEDBACK_CATEGORIES, FeedbackTicketCard } from "./feedback-ticket-card";

interface FeedbackViewProps {
  onNavigateHome?: () => void;
}

export function FeedbackView({}: FeedbackViewProps) {
  const { user, isAdmin: authIsAdmin } = useAuth();
  const clientAdmin = Boolean(user && authIsAdmin);

  const [isAdmin, setIsAdmin] = React.useState(false);
  const [mainTab, setMainTab] = React.useState<"my" | "submit" | "admin">("my");
  const [myFeedback, setMyFeedback] = React.useState<FeedbackWithReplies[]>([]);
  const [allFeedback, setAllFeedback] = React.useState<FeedbackWithReplies[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (user?.email) setStorageString(STORAGE_KEYS.userEmail, user.email);
  }, [user?.email]);

  React.useEffect(() => {
    if (clientAdmin) {
      setIsAdmin(true);
      setMainTab("admin");
    } else {
      setIsAdmin(false);
      setMainTab("my");
    }
  }, [clientAdmin]);

  React.useEffect(() => {
    const handleOpenAdmin = () => {
      setIsAdmin(true);
      setMainTab("admin");
    };
    const handleOpenUser = () => setMainTab("my");
    window.addEventListener("markly-open-admin-feedback", handleOpenAdmin);
    window.addEventListener("markly-open-user-feedback", handleOpenUser);
    return () => {
      window.removeEventListener("markly-open-admin-feedback", handleOpenAdmin);
      window.removeEventListener("markly-open-user-feedback", handleOpenUser);
    };
  }, []);

  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [category, setCategory] = React.useState<"general" | "feature" | "bug" | "improvement">("general");
  const [formError, setFormError] = React.useState("");
  const [formSuccess, setFormSuccess] = React.useState("");
  const [activeReplyId, setActiveReplyId] = React.useState<string | null>(null);
  const [replyMessage, setReplyMessage] = React.useState("");
  const [isReplying, setIsReplying] = React.useState(false);
  const [ticketToDelete, setTicketToDelete] = React.useState<FeedbackWithReplies | null>(null);
  const [expandedCards, setExpandedCards] = React.useState<Record<string, boolean>>({});
  const [userTab, setUserTab] = React.useState<"active" | "history" | "all">("active");
  const [adminTab, setAdminTab] = React.useState<"active" | "history" | "all">("active");
  const [adminSearch, setAdminSearch] = React.useState("");

  const loadFeedbacks = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await feedbackApi.list();
      const userIsAdmin = Boolean(data.isAdmin || clientAdmin);
      setIsAdmin(userIsAdmin);
      if (userIsAdmin) setMainTab("admin");
      setMyFeedback((data.myFeedback || []) as FeedbackWithReplies[]);
      setAllFeedback((data.allFeedback || []) as FeedbackWithReplies[]);
    } catch (e) {
      clientLog.error("Failed to load feedbacks", e);
      if (clientAdmin) {
        setIsAdmin(true);
        setMainTab("admin");
      }
    } finally {
      setIsLoading(false);
    }
  }, [clientAdmin]);

  React.useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    if (!title.trim() || title.trim().length < 3) {
      setFormError("Please enter a title (at least 3 characters).");
      return;
    }
    if (!message.trim() || message.trim().length < 5) {
      setFormError("Please enter detailed feedback (at least 5 characters).");
      return;
    }
    try {
      setIsSubmitting(true);
      const data = await feedbackApi.create({ title, message, category });
      if (!data.success) {
        setFormError("Failed to submit feedback.");
        return;
      }
      setFormSuccess("Thank you! Your feedback has been sent directly to our team.");
      setTitle("");
      setMessage("");
      setCategory("general");
      await loadFeedbacks();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendReply = async (feedbackId: string) => {
    if (!replyMessage.trim()) return;
    try {
      setIsReplying(true);
      const data = await feedbackApi.reply(feedbackId, replyMessage);
      if (data.success) {
        setReplyMessage("");
        setActiveReplyId(null);
        await loadFeedbacks();
      }
    } catch (e) {
      clientLog.error("Failed to send reply", e);
    } finally {
      setIsReplying(false);
    }
  };

  const handleStatusChange = async (feedbackId: string, newStatus: string) => {
    try {
      const data = await feedbackApi.updateStatus(feedbackId, newStatus);
      if (data.success) await loadFeedbacks();
    } catch (e) {
      clientLog.error("Failed to update status", e);
    }
  };

  const handleDeleteTicket = async () => {
    if (!ticketToDelete) return;
    try {
      const data = await feedbackApi.remove(ticketToDelete.id);
      if (data.success) {
        setTicketToDelete(null);
        await loadFeedbacks();
      }
    } catch (e) {
      clientLog.error("Failed to delete feedback ticket", e);
    }
  };

  const filteredUserFeedback = React.useMemo(() => {
    if (userTab === "active") return myFeedback.filter((f) => f.status !== "closed" && f.status !== "fixed");
    if (userTab === "history") return myFeedback.filter((f) => f.status === "closed" || f.status === "fixed");
    return myFeedback;
  }, [myFeedback, userTab]);

  const filteredAdminFeedback = React.useMemo(() => {
    let list = allFeedback;
    if (adminTab === "active") list = list.filter((f) => f.status !== "closed" && f.status !== "fixed");
    else if (adminTab === "history") list = list.filter((f) => f.status === "closed" || f.status === "fixed");
    if (adminSearch.trim()) {
      const q = adminSearch.toLowerCase().trim();
      list = list.filter(
        (f) =>
          f.title.toLowerCase().includes(q) ||
          f.message.toLowerCase().includes(q) ||
          (f.userEmail && f.userEmail.toLowerCase().includes(q)) ||
          (f.userName && f.userName.toLowerCase().includes(q)) ||
          f.category.toLowerCase().includes(q) ||
          f.status.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allFeedback, adminTab, adminSearch]);

  const userActiveCount = myFeedback.filter((f) => f.status !== "closed" && f.status !== "fixed").length;
  const userHistoryCount = myFeedback.filter((f) => f.status === "closed" || f.status === "fixed").length;
  const adminActiveCount = allFeedback.filter((f) => f.status !== "closed" && f.status !== "fixed").length;
  const adminHistoryCount = allFeedback.filter((f) => f.status === "closed" || f.status === "fixed").length;

  const renderTicket = (item: FeedbackWithReplies, showUser: boolean) => (
    <FeedbackTicketCard
      key={item.id}
      item={item}
      showUser={showUser}
      isAdmin={isAdmin}
      isExpanded={expandedCards[item.id] ?? true}
      isActiveReply={activeReplyId === item.id}
      replyMessage={replyMessage}
      isReplying={isReplying}
      onToggleExpand={() => setExpandedCards((prev) => ({ ...prev, [item.id]: !(prev[item.id] ?? true) }))}
      onStatusChange={(newStatus) => handleStatusChange(item.id, newStatus)}
      onRequestDelete={() => setTicketToDelete(item)}
      onStartReply={() => {
        setActiveReplyId(item.id);
        setReplyMessage("");
      }}
      onCancelReply={() => {
        setActiveReplyId(null);
        setReplyMessage("");
      }}
      onReplyMessageChange={setReplyMessage}
      onSendReply={() => handleSendReply(item.id)}
    />
  );

  return (
    <div className="mk-fade-in mx-auto max-w-4xl space-y-5 pb-12">
      <PageHeader className="pb-5">
        <PageHeaderContent className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mk-eyebrow flex items-center gap-1.5">
              <MessageSquarePlus className="h-3 w-3" />
              <span>Community &amp; support</span>
            </span>
            {isAdmin && (
              <Badge className="border-emerald-600/20 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 text-2xs">
                <ShieldCheck className="h-3 w-3" />
                Admin console
              </Badge>
            )}
          </div>
          <PageTitle>Feedback</PageTitle>
          <PageDescription>Share an idea, report a bug or request a feature — submissions are reviewed by the team.</PageDescription>
        </PageHeaderContent>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isAdmin && (
            <div className="flex items-center gap-1 rounded-md border border-border bg-muted/70 p-1 text-xs">
              <button
                type="button"
                onClick={() => setMainTab("admin")}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                  mainTab === "admin" ? "bg-emerald-600 text-white shadow-surface font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin Moderation</span>
                <span className="font-mono text-3xs px-1 py-0.5 rounded bg-black/20">{allFeedback.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab("my")}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  mainTab === "my" ? "bg-card text-foreground shadow-surface font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>My Tickets</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab("submit")}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  mainTab === "submit" ? "bg-card text-foreground shadow-surface font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>New Ticket</span>
              </button>
            </div>
          )}

          <Button size="sm" variant="outline" onClick={loadFeedbacks} disabled={isLoading} className="h-8 text-xs cursor-pointer flex items-center gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </PageHeader>

      {(!isAdmin || mainTab === "submit") && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-surface space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Send className="h-4 w-4 text-primary" />
              Send New Feedback
            </h2>
            <span className="text-xs text-muted-foreground font-mono">Directly stored in database</span>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Select Category</label>
              <div className="flex items-center gap-2 flex-wrap">
                {FEEDBACK_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors border ${
                        isSelected ? "bg-primary text-primary-foreground border-primary shadow-surface" : "bg-muted text-muted-foreground border-border hover:bg-muted/80 hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Folder tree drag & drop performance or custom icons"
                className="w-full text-xs rounded-lg border border-input bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Description &amp; Details</label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Provide as much context as possible. Include steps to reproduce for bugs, or use cases for feature ideas..."
                className="w-full text-xs rounded-lg border border-input bg-background p-3 text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              />
            </div>

            <div className="flex items-center justify-end">
              <Button type="submit" disabled={isSubmitting} className="h-8 px-4 rounded-lg shadow-surface cursor-pointer flex items-center gap-1.5 text-xs">
                {isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Send className="h-3.5 w-3.5" />}
                <span>Submit Feedback</span>
              </Button>
            </div>
          </form>
        </div>
      )}

      {isAdmin && (mainTab === "admin" || !mainTab) && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/10 dark:bg-emerald-950/20 p-5 shadow-surface space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/40 dark:border-emerald-800/40 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-foreground">Admin Feedback Moderation (All Users)</h3>
              </div>
              <p className="text-xs text-muted-foreground">Triage incoming feedback, reply to user threads, close tickets, or delete spam.</p>
            </div>
            <Badge className="bg-emerald-600 text-white text-xs font-mono self-start sm:self-auto">{allFeedback.length} Total Tickets</Badge>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-muted border border-border text-xs font-medium">
              {[
                { id: "active", label: `Needs Attention (${adminActiveCount})` },
                { id: "history", label: `Resolved / Closed History (${adminHistoryCount})` },
                { id: "all", label: `All (${allFeedback.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminTab(t.id as "active" | "history" | "all")}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    adminTab === t.id ? "bg-background text-foreground shadow-surface font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                type="text"
                placeholder="Search user, title, content..."
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                className="h-8 pl-8 pr-7 text-xs rounded-lg border-input bg-background"
              />
              {adminSearch && (
                <button type="button" onClick={() => setAdminSearch("")} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {filteredAdminFeedback.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              {adminSearch ? "No matching tickets found for this query." : "No tickets in this tab."}
            </div>
          ) : (
            <div className="space-y-3">{filteredAdminFeedback.map((item) => renderTicket(item, true))}</div>
          )}
        </div>
      )}

      {(!isAdmin || mainTab === "my") && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-surface space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-primary" />
                My Feedback History
              </h3>
              <p className="text-xs text-muted-foreground">Track the status of your active tickets and review past conversation history.</p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-muted border border-border text-xs font-medium self-start sm:self-auto">
              {[
                { id: "active", label: `Active (${userActiveCount})` },
                { id: "history", label: `Closed History (${userHistoryCount})` },
                { id: "all", label: `All (${myFeedback.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setUserTab(t.id as "active" | "history" | "all")}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    userTab === t.id ? "bg-background text-foreground shadow-surface font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Loading submissions...</span>
            </div>
          ) : filteredUserFeedback.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <p className="text-xs text-muted-foreground">
                {userTab === "history"
                  ? "You have no closed or resolved tickets yet."
                  : userTab === "active"
                  ? "You have no active pending tickets."
                  : "You haven't submitted any feedback yet. We'd love to hear your thoughts!"}
              </p>
            </div>
          ) : (
            <div className="space-y-3">{filteredUserFeedback.map((item) => renderTicket(item, false))}</div>
          )}
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(ticketToDelete)}
        onOpenChange={(open) => !open && setTicketToDelete(null)}
        onConfirm={handleDeleteTicket}
        title="Delete Feedback Ticket"
        description="Permanently delete this feedback ticket and all of its conversation replies from the database? This action cannot be undone."
        itemName={ticketToDelete?.title}
      />
    </div>
  );
}
