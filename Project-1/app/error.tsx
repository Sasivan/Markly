"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCcw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { clientLog } from "@/lib/logger";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    clientLog.error("Route error boundary triggered:", {
      message: error.message,
      digest: error.digest,
    });
  }, [error]);

  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <ErrorState
          title="Unable to load this page"
          description="An unexpected error interrupted loading the workspace. You can retry or return to the home view."
          action={
            <div className="flex items-center justify-center gap-2">
              <Button type="button" size="sm" onClick={reset} className="h-8 gap-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Try again</span>
              </Button>
              <Link
                href="/"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Go home</span>
              </Link>
            </div>
          }
        />
      </div>
    </main>
  );
}
