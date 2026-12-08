"use client";

import Link from "next/link";

import { useAuth } from "@/context/AuthContext";
import styles from "@/app/page.module.scss";

function getGreetingName(fullName: string | null, email: string): string {
  const firstName = fullName?.trim().split(/\s+/)[0];
  return firstName || email;
}

export function HomeLanding() {
  const { status, user } = useAuth();

  if (status === "authenticated" && user !== null) {
    const firstName = getGreetingName(user.full_name, user.email);

    return (
      <main id="main-content" tabIndex={-1} className={styles.main}>
        <section className={styles.intro} aria-labelledby="page-heading">
          <h1 id="page-heading" className={styles.heading}>
            Welcome back, {firstName}
          </h1>
          <p className={styles.lead}>
            Log a quick update as your day unfolds or review your recent
            history on the dashboard.
          </p>

          <div className={styles.actions}>
            <Link href="/checkin" className={styles.primaryLink}>
              Check in
            </Link>
            <Link href="/dashboard" className={styles.secondaryLink}>
              Dashboard
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className={styles.main}>
      <section className={styles.intro} aria-labelledby="page-heading">
        <h1 id="page-heading" className={styles.heading}>
          Spot migraine patterns before they catch you off guard
        </h1>
        <p className={styles.lead}>
          Log quick updates as your day unfolds, by voice, free text, or a
          couple of taps. Flourish brings your sleep, meals, movement, and
          symptoms together so you can notice what builds up over time.
        </p>

        {status === "unauthenticated" && (
          <div className={styles.actions}>
            <Link href="/register" className={styles.primaryLink}>
              Create an account
            </Link>
            <Link href="/login" className={styles.secondaryLink}>
              Sign in
            </Link>
          </div>
        )}
      </section>

      <ul className={styles.highlights} aria-label="How Flourish helps">
        <li className={styles.highlightCard}>
          <h2 className={styles.highlightTitle}>Quick updates in seconds</h2>
          <p className={styles.highlightBody}>
            Dictate or type a short note whenever something happens and confirm
            only the details Flourish picks up.
          </p>
        </li>
        <li className={styles.highlightCard}>
          <h2 className={styles.highlightTitle}>Built around real days</h2>
          <p className={styles.highlightBody}>
            Log breakfast in the morning, a run at lunch, and symptoms later on.
            Same-day updates merge into one clean record.
          </p>
        </li>
        <li className={styles.highlightCard}>
          <h2 className={styles.highlightTitle}>Calm on rough days</h2>
          <p className={styles.highlightBody}>
            Designed with low-glare themes, clear typography, and short focused
            controls so tracking never feels like homework.
          </p>
        </li>
      </ul>
    </main>
  );
}
