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

function SunIcon({ active }: { active: boolean }) {
  return (
    <svg
      className={`${styles.icon} ${active ? styles.iconActive : ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="2" x2="12" y2="5" />
      <line x1="12" y1="19" x2="12" y2="22" />
      <line x1="4.93" y1="4.93" x2="7.05" y2="7.05" />
      <line x1="16.95" y1="16.95" x2="19.07" y2="19.07" />
      <line x1="2" y1="12" x2="5" y2="12" />
      <line x1="19" y1="12" x2="22" y2="12" />
      <line x1="4.93" y1="19.07" x2="7.05" y2="16.95" />
      <line x1="16.95" y1="7.05" x2="19.07" y2="4.93" />
    </svg>
  );
}

function MoonIcon({ active }: { active: boolean }) {
  return (
    <svg
      className={`${styles.icon} ${active ? styles.iconActive : ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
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
      <span className={styles.srOnly}>Dark theme</span>
      <SunIcon active={!isDarkTheme} />
      <span
        aria-hidden="true"
        className={`${styles.track} ${isDarkTheme ? styles.trackActive : ""}`}
      >
        <span
          className={`${styles.thumb} ${isDarkTheme ? styles.thumbActive : ""}`}
        />
      </span>
      <MoonIcon active={isDarkTheme} />
    </button>
  );
}
