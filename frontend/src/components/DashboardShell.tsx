"use client";

import Link from "next/link";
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
} from "@/lib/checkins";
import type {
  CheckInCreatePayload,
  CheckInExtractionResponse,
  CheckInRecord,
} from "@/lib/checkinTypes";
import { findTodayMeals } from "@/lib/meals";
import styles from "./DashboardShell.module.scss";

export type WorkspaceView = "checkin" | "dashboard";

interface DashboardShellProps {
  activeView?: WorkspaceView;
}

function isTodayRecord(isoString: string, now: Date): boolean {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  );
}

function getGreetingName(fullName: string | null, email: string): string {
  const firstName = fullName?.trim().split(/\s+/)[0];
  return firstName || email;
}

export function DashboardShell({ activeView = "checkin" }: DashboardShellProps) {
  const router = useRouter();
  const { status, user, accessToken } = useAuth();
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

  const displayName = getGreetingName(user.full_name, user.email);
  const now = new Date();
  const todayCheckIns = checkIns.filter((item) =>
    isTodayRecord(item.recorded_at, now),
  );

  return (
    <main id="main-content" tabIndex={-1} className={styles.main}>
      <section className={styles.topBar} aria-labelledby="dashboard-heading">
        <div className={styles.identity}>
          <h1 id="dashboard-heading" className={styles.heading}>
            Welcome, {displayName}
          </h1>
          <p className={styles.email}>{user.email}</p>
        </div>
      </section>

      <div className={styles.workspaceLayout}>
        <nav className={styles.sidebar} aria-label="Workspace sections">
          <Link
            href="/checkin"
            aria-current={activeView === "checkin" ? "page" : undefined}
            className={`${styles.navButton} ${activeView === "checkin" ? styles.navButtonActive : ""}`}
          >
            Check in
          </Link>
          <Link
            href="/dashboard"
            aria-current={activeView === "dashboard" ? "page" : undefined}
            className={`${styles.navButton} ${activeView === "dashboard" ? styles.navButtonActive : ""}`}
          >
            Dashboard
          </Link>
        </nav>

        <div className={styles.content}>
          {loadError !== null && (
            <div className={styles.card} role="alert">
              {loadError}
            </div>
          )}

          {activeView === "checkin" ? (
            <>
              <CheckInForm
                suggestedCycleDay={suggestedCycleDay}
                todayMeals={findTodayMeals(checkIns)}
                onExtractNote={handleExtractNote}
                onSubmitCheckIn={handleCreateCheckIn}
              />

              <CheckInHistory
                heading="Today's log"
                emptyMessage="Nothing logged yet today. Add a quick update above or tap a section."
                items={todayCheckIns}
                isLoading={isLoadingCheckIns}
                onDelete={handleDeleteCheckIn}
              />
            </>
          ) : (
            <CheckInHistory
              heading="Check-in history"
              emptyMessage="No check-ins logged yet."
              items={checkIns}
              isLoading={isLoadingCheckIns}
              showFilters
              onDelete={handleDeleteCheckIn}
            />
          )}
        </div>
      </div>
    </main>
  );
}
