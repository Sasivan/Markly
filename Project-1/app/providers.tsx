"use client";

import * as React from "react";
import { z } from "zod";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { AuthProvider } from "@/components/auth/auth-context";
import { AuthModal } from "@/components/auth/auth-modal";
import { Toaster } from "@/components/ui/toast";

// Prevent Zod v4 JIT compiler from probing new Function("") under strict script-src CSP
z.config({ jitless: true });

export function Providers({
  children,
  nonce,
}: {
  children: React.ReactNode;
  nonce?: string;
}) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 30, // 30 seconds
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      enableColorScheme={false}
      disableTransitionOnChange
      nonce={nonce}
    >
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Toaster>
            {children}
            <AuthModal />
          </Toaster>
        </AuthProvider>
      </QueryClientProvider>
    </NextThemesProvider>
  );
}

