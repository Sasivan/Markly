import * as React from "react";
import { AlertCircle, Inbox, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-border bg-secondary/15 px-6 py-8 gap-2",
        className
      )}
    >
      <div className="h-9 w-9 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground shadow-surface">
        {icon || <Inbox className="h-4 w-4" />}
      </div>
      <div className="space-y-1 max-w-sm">
        <p className="text-xs font-semibold text-foreground">{title}</p>
        {description && (
          <p className="text-2xs text-muted-foreground leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  description,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-6 gap-2",
        className
      )}
    >
      <AlertCircle className="h-5 w-5 text-destructive" />
      <div className="space-y-1 max-w-sm">
        <p className="text-xs font-semibold text-foreground">{title}</p>
        <p className="text-2xs text-muted-foreground leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({ label = "Loading...", className }: LoadingStateProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground",
        className
      )}
    >
      <Loader2 className="h-4 w-4 animate-spin text-primary" />
      <span>{label}</span>
    </div>
  );
}
