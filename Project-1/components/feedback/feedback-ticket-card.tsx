"use client";

import * as React from "react";
import {
  Bug,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  MessageCircle,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  User as UserIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FeedbackWithReplies } from "@/server/db/schema";

export const FEEDBACK_STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; border: string; darkBg: string }
> = {
  received: { label: "Received", color: "text-muted-foreground", bg: "bg-secondary", darkBg: "", border: "border-border" },
  under_review: { label: "Under Review", color: "text-amber-700 dark:text-amber-400", bg: "bg-amber-500/10", darkBg: "", border: "border-amber-500/30" },
  processing: { label: "In Processing", color: "text-primary", bg: "bg-primary/10", darkBg: "", border: "border-primary/30" },
  fixed: { label: "Fixed", color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-500/10", darkBg: "", border: "border-emerald-500/30" },
  planned: { label: "Planned", color: "text-foreground", bg: "bg-secondary", darkBg: "", border: "border-border-strong" },
  closed: { label: "Closed", color: "text-foreground", bg: "bg-secondary", darkBg: "", border: "border-border" },
};

export const FEEDBACK_CATEGORIES: Array<{
  id: "general" | "feature" | "bug" | "improvement";
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "general", label: "General", icon: MessageSquarePlus },
  { id: "feature", label: "Feature Idea", icon: Sparkles },
  { id: "bug", label: "Bug Report", icon: Bug },
  { id: "improvement", label: "Improvement", icon: TrendingUp },
];

export function FeedbackTicketCard({
  item,
  showUser,
  isAdmin,
  isExpanded,
  isActiveReply,
  replyMessage,
  isReplying,
  onToggleExpand,
  onStatusChange,
  onRequestDelete,
  onStartReply,
  onCancelReply,
  onReplyMessageChange,
  onSendReply,
}: {
  item: FeedbackWithReplies;
  showUser: boolean;
  isAdmin: boolean;
  isExpanded: boolean;
  isActiveReply: boolean;
  replyMessage: string;
  isReplying: boolean;
  onToggleExpand: () => void;
  onStatusChange: (newStatus: string) => void;
  onRequestDelete: () => void;
  onStartReply: () => void;
  onCancelReply: () => void;
  onReplyMessageChange: (val: string) => void;
  onSendReply: () => void;
}) {
  const repliesCount = item.replies?.length || 0;
  const statusCfg = FEEDBACK_STATUS_CONFIG[item.status] || FEEDBACK_STATUS_CONFIG.received;
  const isClosed = item.status === "closed";

  return (
    <div className={`rounded-lg border bg-card p-4 shadow-surface space-y-3 transition-colors ${isClosed ? "border-border/60 opacity-90" : "border-border"}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-medium border ${statusCfg.color} ${statusCfg.bg} ${statusCfg.darkBg} ${statusCfg.border}`}>
            {statusCfg.label}
          </span>
          <Badge variant="outline" className="text-xs font-mono capitalize border-border text-muted-foreground">
            {item.category}
          </Badge>
          <span className="text-xs text-muted-foreground font-mono flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
          </span>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-mono text-muted-foreground mr-0.5">Tag:</span>
            {["received", "under_review", "processing", "fixed", "planned"].map((st) => {
              const cfg = FEEDBACK_STATUS_CONFIG[st];
              const active = item.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusChange(st)}
                  className={`text-xs px-2 py-0.5 rounded cursor-pointer transition-colors font-medium ${
                    active ? "bg-primary text-primary-foreground font-semibold" : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
            {isClosed ? (
              <button
                type="button"
                onClick={() => onStatusChange("under_review")}
                className="text-xs px-2 py-0.5 rounded cursor-pointer transition-colors font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100"
                title="Reopen ticket"
              >
                Reopen
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStatusChange("closed")}
                className="text-xs px-2 py-0.5 rounded cursor-pointer transition-colors font-medium bg-muted text-muted-foreground border border-border hover:bg-destructive/10 hover:text-destructive"
                title="Close ticket and move to history"
              >
                Close
              </button>
            )}
            <button
              type="button"
              onClick={onRequestDelete}
              aria-label="Permanently delete ticket"
              className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer transition-colors ml-1"
              title="Permanently delete ticket"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div>
        <h4 className="text-sm font-semibold text-foreground flex items-center justify-between">
          <span className={isClosed ? "line-through text-muted-foreground" : ""}>{item.title}</span>
          <button type="button" onClick={onToggleExpand} className="text-muted-foreground hover:text-foreground cursor-pointer p-1">
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </h4>
        <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap leading-relaxed">{item.message}</p>
        {showUser && (
          <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/50 text-xs text-muted-foreground font-mono">
            <UserIcon className="h-3 w-3" />
            <span className="font-medium text-foreground">{item.userName || "User"}</span>
            {item.userEmail && <span>({item.userEmail})</span>}
          </div>
        )}
      </div>

      {isExpanded && (
        <div className="pt-2 border-t border-border/60 space-y-2.5">
          {repliesCount > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 font-mono">
                <MessageCircle className="h-3 w-3" />
                Conversation Thread ({repliesCount})
              </span>
              <div className="space-y-2 pl-3 border-l-2 border-primary/30 ml-1">
                {item.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className={`p-2.5 rounded-lg text-xs space-y-1 ${reply.isAdmin ? "bg-primary/5 border border-primary/20" : "bg-muted/50 border border-border"}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-foreground">{reply.userName || (reply.isAdmin ? "Admin (Sasivan)" : "User")}</span>
                        {reply.isAdmin && (
                          <span className="px-1.5 py-0.5 rounded text-xs font-mono font-medium bg-primary text-primary-foreground flex items-center gap-0.5">
                            <ShieldCheck className="h-3 w-3" />
                            Admin
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">
                        {new Date(reply.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p className="text-foreground/90 whitespace-pre-wrap">{reply.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isActiveReply ? (
            <div className="pt-1 space-y-2">
              <textarea
                value={replyMessage}
                onChange={(e) => onReplyMessageChange(e.target.value)}
                placeholder={isAdmin ? "Type your official admin response..." : "Add a reply to this thread..."}
                rows={2}
                className="w-full text-xs rounded-lg border border-input bg-background p-2.5 text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              />
              <div className="flex items-center justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={onCancelReply} className="h-7 text-xs">
                  Cancel
                </Button>
                <Button size="sm" onClick={onSendReply} disabled={isReplying || !replyMessage.trim()} className="h-7 text-xs">
                  {isReplying ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Send className="h-3 w-3 mr-1" />}
                  Reply
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onStartReply}
              className="text-xs font-medium text-primary hover:underline cursor-pointer flex items-center gap-1 font-mono"
            >
              <MessageSquarePlus className="h-3 w-3" />
              {isAdmin ? "Write back as Admin" : "Reply to thread"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
