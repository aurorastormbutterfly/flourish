"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { FlourishLogo } from "@/components/FlourishLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import type { Theme } from "@/lib/theme";
import styles from "./AppHeader.module.scss";

interface AppHeaderProps {
  initialTheme: Theme | null;
}

function SettingsCogIcon() {
  return (
    <svg
      className={styles.cogIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function AppHeader({ initialTheme }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, logout } = useAuth();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const menuId = useId();
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSettingsOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsSettingsOpen(false);
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setIsSettingsOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isSettingsOpen]);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await logout();
      setIsSettingsOpen(false);
      router.replace("/login");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link
          href={status === "authenticated" ? "/dashboard" : "/"}
          className={styles.brand}
        >
          <FlourishLogo />
        </Link>

        <div className={styles.actions}>
          {status !== "authenticated" && (
            <nav aria-label="Primary">
              <ul className={styles.navList}>
                <li>
                  <Link
                    href="/login"
                    className={styles.navLink}
                    aria-current={pathname === "/login" ? "page" : undefined}
                  >
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link
                    href="/register"
                    className={styles.navLink}
                    aria-current={pathname === "/register" ? "page" : undefined}
                  >
                    Create account
                  </Link>
                </li>
              </ul>
            </nav>
          )}

          <div className={styles.settingsMenu} ref={menuContainerRef}>
            <button
              type="button"
              className={`${styles.cogButton} ${isSettingsOpen ? styles.cogButtonOpen : ""}`}
              aria-label="Settings"
              aria-expanded={isSettingsOpen}
              aria-controls={menuId}
              onClick={() => setIsSettingsOpen((open) => !open)}
            >
              <SettingsCogIcon />
            </button>

            <div
              id={menuId}
              className={styles.popover}
              hidden={!isSettingsOpen}
            >
              <div className={styles.popoverRow}>
                <span className={styles.popoverLabel}>Theme</span>
                <ThemeToggle initialTheme={initialTheme} />
              </div>

              {status === "authenticated" && (
                <>
                  <hr className={styles.divider} />
                  <button
                    type="button"
                    className={styles.signOutButton}
                    onClick={() => void handleSignOut()}
                    disabled={isSigningOut}
                    aria-busy={isSigningOut}
                  >
                    {isSigningOut ? "Signing out..." : "Sign out"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
