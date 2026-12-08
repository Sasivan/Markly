"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </DialogPrimitive.Root>
  );
}

export const DialogTrigger = DialogPrimitive.Trigger;

export const DialogContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Popup> & {
    showCloseButton?: boolean;
  }
>(({ className, children, showCloseButton = false, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Backdrop className="fixed inset-0 z-overlay bg-black/55 transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
    <div className="fixed inset-0 z-modal flex items-center justify-center p-4 pointer-events-none">
      <DialogPrimitive.Popup
        ref={ref}
        className={cn(
          "pointer-events-auto relative w-full rounded-xl border border-border bg-card text-card-foreground shadow-overlay",
          "p-5 max-w-[94vw] max-h-[88vh] overflow-y-auto mk-scroll",
          "transition-[transform,opacity] duration-150 ease-out",
          "data-[starting-style]:scale-[0.985] data-[starting-style]:opacity-0",
          "data-[ending-style]:scale-[0.985] data-[ending-style]:opacity-0",
          "outline-none",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && <DialogClose />}
      </DialogPrimitive.Popup>
    </div>
  </DialogPrimitive.Portal>
));
DialogContent.displayName = "DialogContent";

export function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 text-left border-b border-border pb-3 mb-4",
        className
      )}
      {...props}
    />
  );
}

export function DialogFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 mt-4 border-t border-border",
        className
      )}
      {...props}
    />
  );
}

export const DialogTitle = React.forwardRef<
  HTMLHeadingElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-sm font-semibold leading-5 tracking-[-0.01em] text-foreground",
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

export const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-xs leading-5 text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = "DialogDescription";

export const DialogClose = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Close>
>(({ className, children, ...props }, ref) => (
  <DialogPrimitive.Close
    ref={ref}
    aria-label="Close dialog"
    className={cn(
      "absolute right-3 top-3 h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
      "text-muted-foreground hover:bg-accent hover:text-foreground",
      "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
      className
    )}
    {...props}
  >
    {children || <X className="h-3.5 w-3.5" />}
  </DialogPrimitive.Close>
));
DialogClose.displayName = "DialogClose";
