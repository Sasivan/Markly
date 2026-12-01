import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/empty-state";

export interface ContentContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "default" | "narrow" | "wide";
}

export function ContentContainer({
  size = "default",
  className,
  ...props
}: ContentContainerProps) {
  return (
    <div
      data-slot="content-container"
      className={cn(
        "mk-page flex flex-col gap-6",
        size === "narrow" && "max-w-5xl",
        size === "wide" && "max-w-[1600px]",
        className
      )}
      {...props}
    />
  );
}

export interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  bordered?: boolean;
}

export function PageHeader({
  bordered = true,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        bordered && "border-b border-border/70 pb-4",
        className
      )}
      {...props}
    />
  );
}

export function PageHeaderContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="page-header-content"
      className={cn("flex min-w-0 flex-col gap-1", className)}
      {...props}
    />
  );
}

export function PageTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h1
      data-slot="page-title"
      className={cn(
        "text-xl sm:text-2xl font-semibold tracking-[-0.025em] leading-tight text-foreground",
        className
      )}
      {...props}
    />
  );
}

export function PageDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      data-slot="page-description"
      className={cn("mk-lede", className)}
      {...props}
    />
  );
}

export function PageActions({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="page-actions"
      className={cn("flex flex-wrap items-center gap-2 shrink-0", className)}
      {...props}
    />
  );
}

export interface SectionHeaderProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
}

export function SectionHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
  ...props
}: SectionHeaderProps) {
  return (
    <div
      data-slot="section-header"
      className={cn(
        "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        {eyebrow && <span className="mk-eyebrow">{eyebrow}</span>}
        <h2 className="mk-section-title flex items-center gap-2">{title}</h2>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export function PageToolbar({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="page-toolbar"
      className={cn(
        "flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
      {...props}
    />
  );
}

export function SearchToolbar({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="search-toolbar"
      className={cn("flex flex-1 flex-wrap items-center gap-2 min-w-0", className)}
      {...props}
    />
  );
}

export function FilterGroup({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="filter-group"
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      {...props}
    />
  );
}

export function Breadcrumb({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <nav
      aria-label="Breadcrumb"
      data-slot="breadcrumb"
      className={cn("flex flex-wrap items-center gap-1 text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

export function BreadcrumbItem({
  active,
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { active?: boolean }) {
  return (
    <span
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex items-center gap-1",
        active ? "font-medium text-foreground" : "text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

export function BreadcrumbSeparator({
  className,
}: {
  className?: string;
}) {
  return (
    <ChevronRight
      aria-hidden="true"
      className={cn("size-3.5 text-muted-foreground/60 shrink-0", className)}
    />
  );
}

export { EmptyState, ErrorState, LoadingState };
