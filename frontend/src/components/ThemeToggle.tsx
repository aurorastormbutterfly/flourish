"use client";

import { useEffect, useState } from "react";

import {
  applyThemeToDocument,
  getNextTheme,
  persistThemeCookie,
  resolveInitialTheme,
  type Theme,
} from "@/lib/theme";
import styles from "./ThemeToggle.module.scss";

interface ThemeToggleProps {
  initialTheme: Theme | null;
}

export function ThemeToggle({ initialTheme }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>(() => initialTheme ?? "light");

  useEffect(() => {
    const prefersDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const resolvedTheme = resolveInitialTheme(
      initialTheme,
      prefersDarkQuery.matches,
    );
    setTheme(resolvedTheme);
    applyThemeToDocument(resolvedTheme);
  }, [initialTheme]);

  function handleToggle(): void {
    const nextTheme = getNextTheme(theme);
    setTheme(nextTheme);
    applyThemeToDocument(nextTheme);
    persistThemeCookie(nextTheme);
  }

  const isDarkTheme = theme === "dark";

  return (
    <button
      type="button"
      className={styles.toggleButton}
      aria-pressed={isDarkTheme}
      onClick={handleToggle}
    >
      <span className={styles.label}>Dark theme</span>
      <span
        aria-hidden="true"
        className={`${styles.track} ${isDarkTheme ? styles.trackActive : ""}`}
      >
        <span
          className={`${styles.thumb} ${isDarkTheme ? styles.thumbActive : ""}`}
        />
      </span>
    </button>
  );
}
