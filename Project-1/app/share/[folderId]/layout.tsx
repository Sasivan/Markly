import type { Metadata } from "next";
import * as React from "react";

export const metadata: Metadata = {
  title: "Shared Collection — Markly",
  description: "Explore a curated collection of bookmarks shared via Markly.",
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Shared Collection — Markly",
    description: "Explore a curated collection of bookmarks shared via Markly.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Shared Collection — Markly",
    description: "Explore a curated collection of bookmarks shared via Markly.",
  },
};

export default function ShareLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
