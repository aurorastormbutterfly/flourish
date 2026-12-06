"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import type { Theme } from "@/lib/theme";
import styles from "./AppHeader.module.scss";

interface AppHeaderProps {
  initialTheme: Theme | null;
}

export function AppHeader({ initialTheme }: AppHeaderProps) {
  const pathname = usePathname();
  const { status } = useAuth();

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand}>
          Flourish
        </Link>

        <div className={styles.actions}>
          <nav aria-label="Primary">
            <ul className={styles.navList}>
              {status === "authenticated" ? (
                <li>
                  <Link
                    href="/dashboard"
                    className={styles.navLink}
                    aria-current={pathname === "/dashboard" ? "page" : undefined}
                  >
                    Dashboard
                  </Link>
                </li>
              ) : (
                <>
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
                      aria-current={
                        pathname === "/register" ? "page" : undefined
                      }
                    >
                      Create account
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>

          <ThemeToggle initialTheme={initialTheme} />
        </div>
      </div>
    </header>
  );
}
