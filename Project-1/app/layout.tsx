import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { PwaRegistrar } from "@/components/pwa-registrar";
import { APP_SHELL_META } from "@/lib/theme/palettes";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-stack",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Markly — Visual Bookmark Workspace",
  description:
    "A precise, distraction-free bookmark workspace with visual analytics, nested collections, and an interactive knowledge graph.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: APP_SHELL_META.themeLight },
    { media: "(prefers-color-scheme: dark)", color: APP_SHELL_META.themeDark },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let nonce: string | undefined;
  try {
    nonce = (await headers()).get("x-nonce") ?? undefined;
  } catch {
    nonce = undefined;
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `try{var a=localStorage.getItem('markly_accent');if(a){document.documentElement.setAttribute('data-accent',a);}var c=localStorage.getItem('markly_accent_color');if(c){document.documentElement.style.setProperty('--primary',c);document.documentElement.style.setProperty('--ring',c);}}catch(e){}`,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${mono.variable} font-sans min-h-screen bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary`}
      >
        <Providers nonce={nonce}>
          <PwaRegistrar />
          {children}
        </Providers>
      </body>
    </html>
  );
}
