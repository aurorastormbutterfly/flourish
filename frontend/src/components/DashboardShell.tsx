"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import styles from "./DashboardShell.module.scss";

export function DashboardShell() {
  const router = useRouter();
  const { status, user, logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [router, status]);

  async function handleSignOut() {
    setIsSigningOut(true);
    await logout();
    router.replace("/login");
  }

  if (status === "loading") {
    return (
      <main id="main-content" tabIndex={-1} className={styles.main}>
        <p className={styles.statusMessage} role="status">
          Restoring your session...
        </p>
      </main>
    );
  }

  if (status !== "authenticated" || user === null) {
    return (
      <main id="main-content" tabIndex={-1} className={styles.main}>
        <p className={styles.statusMessage} role="status">
          Redirecting to sign in...
        </p>
      </main>
    );
  }

  const displayName = user.full_name ?? user.email;

  return (
    <main id="main-content" tabIndex={-1} className={styles.main}>
      <section className={styles.topBar} aria-labelledby="dashboard-heading">
        <div className={styles.identity}>
          <h1 id="dashboard-heading" className={styles.heading}>
            Welcome, {displayName}
          </h1>
          <p className={styles.email}>{user.email}</p>
        </div>

        <button
          type="button"
          className={styles.signOutButton}
          onClick={handleSignOut}
          disabled={isSigningOut}
          aria-busy={isSigningOut}
        >
          {isSigningOut ? "Signing out..." : "Sign out"}
        </button>
      </section>

      <section className={styles.card} aria-labelledby="checkins-heading">
        <h2 id="checkins-heading" className={styles.cardHeading}>
          Your check-ins
        </h2>
        <p className={styles.cardBody}>
          Your account is protected and ready. Structured migraine check-ins and
          your history timeline will live here in Epic 2.
        </p>
      </section>
    </main>
  );
}
