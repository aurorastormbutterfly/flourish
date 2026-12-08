"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { FlourishLogo } from "@/components/FlourishLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import type { Theme } from "@/lib/theme";
import styles from "./AppHeader.module.scss";

interface AppHeaderProps {
  initialTheme: Theme | null;
}

export function AppHeader({ initialTheme }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await logout();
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

          <ThemeToggle initialTheme={initialTheme} />

          {status === "authenticated" && (
            <button
              type="button"
              className={styles.signOutButton}
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              aria-busy={isSigningOut}
            >
              {isSigningOut ? "Signing out..." : "Sign out"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
