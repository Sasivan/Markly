"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalFormatControls } from "@/components/ui/modal-format-controls";
import {
  ModalResizeHandles,
  useResizableModal,
  type ModalFormat,
  type UseResizableModalOptions,
  type UseResizableModalReturn,
} from "@/lib/use-resizable-modal";
import { cn } from "@/lib/utils";

const ResizableDialogContext = React.createContext<UseResizableModalReturn | null>(null);

export function useResizableDialog(): UseResizableModalReturn {
  const ctx = React.useContext(ResizableDialogContext);
  if (!ctx) {
    throw new Error("useResizableDialog must be used inside <ResizableDialog>");
  }
  return ctx;
}

export interface ResizableDialogProps extends UseResizableModalOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contentClassName?: string;
  showCloseButton?: boolean;
  children: React.ReactNode | ((ctx: UseResizableModalReturn) => React.ReactNode);
}

/**
 * Unified resizable modal wrapper combining @base-ui/react Dialog,
 * 8-direction resize handles, viewport clamping, and format/reset state.
 */
export function ResizableDialog({
  open,
  onOpenChange,
  contentClassName,
  showCloseButton = false,
  children,
  ...modalOptions
}: ResizableDialogProps) {
  const resizeCtx = useResizableModal(modalOptions);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        style={resizeCtx.modalStyle}
        showCloseButton={showCloseButton}
        className={cn(
          "relative max-w-[95vw] p-5 max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card shadow-overlay max-sm:fixed max-sm:inset-0 max-sm:!w-screen max-sm:!h-dvh max-sm:!max-w-none max-sm:!max-h-dvh max-sm:!rounded-none max-sm:p-4",
          resizeCtx.isResizing ? "select-none" : undefined,
          contentClassName
        )}
      >
        <div className="max-sm:hidden" aria-hidden="true">
          <ModalResizeHandles onStartResize={resizeCtx.startResize} />
        </div>
        <ResizableDialogContext.Provider value={resizeCtx}>
          {typeof children === "function" ? children(resizeCtx) : children}
        </ResizableDialogContext.Provider>
      </DialogContent>
    </Dialog>
  );
}

interface ResizableDialogHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  titleClassName?: string;
  descriptionClassName?: string;
  className?: string;
  actions?: React.ReactNode;
  controlsClassName?: string;
}

export function ResizableDialogHeader({
  title,
  description,
  titleClassName = "text-base font-semibold",
  descriptionClassName = "text-xs text-muted-foreground",
  className,
  actions,
  controlsClassName,
}: ResizableDialogHeaderProps) {
  const { format, toggleFormat, hasCustomSize, handleRestoreDefaults } = useResizableDialog();

  return (
    <DialogHeader className={className}>
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <DialogTitle className={titleClassName}>{title}</DialogTitle>
          {description ? (
            <DialogDescription className={descriptionClassName}>{description}</DialogDescription>
          ) : null}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {actions}
          <ModalFormatControls
            format={format}
            onToggleFormat={toggleFormat}
            hasCustomSize={hasCustomSize}
            onRestoreDefaults={handleRestoreDefaults}
            className={controlsClassName}
          />
        </div>
      </div>
    </DialogHeader>
  );
}

export { DialogFooter as ResizableDialogFooter, ModalFormatControls };
export type { ModalFormat };
