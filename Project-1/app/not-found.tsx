import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-border/80 bg-card/60 px-6 py-10 text-center space-y-4 shadow-surface">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-secondary text-muted-foreground">
          <Compass className="h-4 w-4" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-base font-semibold tracking-tight text-foreground">
            Page not found
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The page or shared collection you requested does not exist or is no longer available.
          </p>
        </div>
        <div className="pt-1">
          <Link
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Return to workspace</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
