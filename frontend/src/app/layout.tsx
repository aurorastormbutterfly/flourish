import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { ThemeToggle } from "@/components/ThemeToggle";
import { parseThemePreference, THEME_COOKIE_NAME } from "@/lib/theme";
import "@/styles/globals.scss";
import styles from "./layout.module.scss";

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
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <span className={styles.brand}>Flourish</span>
            <ThemeToggle initialTheme={savedTheme} />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
