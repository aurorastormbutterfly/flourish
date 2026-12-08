"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { CheckInForm } from "@/components/CheckInForm";
import { CheckInHistory } from "@/components/CheckInHistory";
import { useAuth } from "@/context/AuthContext";
import {
  createCheckIn,
  deleteCheckIn,
  extractCheckInFromNote,
  fetchCheckIns,
  type CheckInCreatePayload,
  type CheckInExtractionResponse,
  type CheckInRecord,
} from "@/lib/checkins";
import { findTodayMeals } from "@/lib/meals";
import styles from "./DashboardShell.module.scss";

export function DashboardShell() {
  const router = useRouter();
  const { status, user, accessToken, logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [suggestedCycleDay, setSuggestedCycleDay] = useState<number | null>(
    null,
  );
  const [isLoadingCheckIns, setIsLoadingCheckIns] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [router, status]);

  const loadCheckIns = useCallback(
    async (token: string, signal?: AbortSignal) => {
      setIsLoadingCheckIns(true);
      setLoadError(null);
      try {
        const data = await fetchCheckIns(token, signal);
        setCheckIns(data.items);
        setSuggestedCycleDay(data.suggested_cycle_day);
      } catch {
        if (!signal?.aborted) {
          setLoadError("Unable to load your check-in history right now.");
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoadingCheckIns(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }
    const controller = new AbortController();
    void loadCheckIns(accessToken, controller.signal);
    return () => controller.abort();
  }, [accessToken, loadCheckIns, status]);

  async function handleExtractNote(
    rawText: string,
  ): Promise<CheckInExtractionResponse> {
    if (!accessToken) {
      throw new Error("Session expired. Please sign in again.");
    }
    return extractCheckInFromNote(accessToken, rawText);
  }

  async function handleCreateCheckIn(payload: CheckInCreatePayload) {
    if (!accessToken) {
      return;
    }
    const saved = await createCheckIn(accessToken, payload);
    setCheckIns((previous) => {
      const exists = previous.some((item) => item.id === saved.id);
      if (exists) {
        return previous.map((item) => (item.id === saved.id ? saved : item));
      }
      return [saved, ...previous];
    });
    if (saved.cycle_day !== null) {
      setSuggestedCycleDay(saved.cycle_day);
    }
  }

  async function handleDeleteCheckIn(checkinId: string) {
    if (!accessToken) {
      return;
    }
    await deleteCheckIn(accessToken, checkinId);
    await loadCheckIns(accessToken);
  }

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

      <CheckInForm
        suggestedCycleDay={suggestedCycleDay}
        todayMeals={findTodayMeals(checkIns)}
        onExtractNote={handleExtractNote}
        onSubmitCheckIn={handleCreateCheckIn}
      />

      {loadError !== null && (
        <div className={styles.card} role="alert">
          {loadError}
        </div>
      )}

      <CheckInHistory
        items={checkIns}
        isLoading={isLoadingCheckIns}
        onDelete={handleDeleteCheckIn}
      />
    </main>
  );
}
