import type { MetadataRoute } from "next";
import { APP_SHELL_META } from "@/lib/theme/palettes";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Markly — Notion-Style Bookmark Manager",
    short_name: "Markly",
    description: "A fast, Notion-style bookmark manager with visual analytics and unlimited folder nesting.",
    start_url: "/",
    display: "standalone",
    background_color: APP_SHELL_META.manifestBackground,
    theme_color: APP_SHELL_META.manifestTheme,
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/favicon.ico",
        sizes: "48x48",
        type: "image/x-icon",
      },
    ],
    share_target: {
      action: "/",
      method: "GET",
      params: {
        title: "title",
        text: "text",
        url: "url",
      },
    },
  };
}

