"use client";

import * as React from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

interface ConfirmDeleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  description?: string;
  itemName?: string;
  isBulk?: boolean;
  count?: number;
}

export function ConfirmDeleteModal({
  open,
  onOpenChange,
  onConfirm,
  title = "Delete Bookmark",
  description,
  itemName,
  isBulk = false,
  count = 1,
}: ConfirmDeleteModalProps) {
  const [isDeleting, setIsDeleting] = React.useState(false);

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md p-6">
        <AlertDialogHeader>
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center font-semibold text-sm flex-shrink-0">
              <Trash2 className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <AlertDialogTitle className="text-sm font-semibold text-foreground">
                {title}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-muted-foreground">
                {description ||
                  (isBulk
                    ? `Are you sure you want to delete ${count} selected bookmarks? This action cannot be undone.`
                    : itemName
                    ? `Are you sure you want to delete "${itemName}"? This action cannot be undone.`
                    : "Are you sure you want to delete this item? This action cannot be undone.")}
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <AlertDialogFooter className="mt-5 pt-4 border-t border-border">
          <AlertDialogCancel
            type="button"
            disabled={isDeleting}
            className="cursor-pointer text-xs h-8 px-4 font-medium"
          >
            Cancel
          </AlertDialogCancel>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            loading={isDeleting}
            onClick={handleConfirm}
            className="cursor-pointer text-xs h-8 px-4 font-semibold gap-1.5"
          >
            {!isDeleting && <Trash2 className="h-3.5 w-3.5" />}
            <span>{isDeleting ? "Deleting..." : "Delete"}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

