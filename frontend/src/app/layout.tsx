import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/AppHeader";
import { AuthProvider } from "@/context/AuthContext";
import { parseThemePreference, THEME_COOKIE_NAME } from "@/lib/theme";
import "@/styles/globals.scss";

export const metadata: Metadata = {
  title: "Flourish",
  description: "Proactive chronic condition tracking, starting with migraines.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const cookieStore = await cookies();
  const savedTheme = parseThemePreference(
    cookieStore.get(THEME_COOKIE_NAME)?.value,
  );

  return (
    <html
      lang="en"
      data-theme={savedTheme ?? undefined}
      suppressHydrationWarning
    >
      <body>
        <a href="#main-content" className="skipLink">
          Skip to main content
        </a>
        <AuthProvider>
          <AppHeader initialTheme={savedTheme} />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
