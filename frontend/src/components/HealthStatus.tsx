"use client";

import { useCallback, useEffect, useState } from "react";

import { API_BASE_URL, fetchHealth, type HealthResponse } from "@/lib/api";
import styles from "./HealthStatus.module.scss";

type HealthState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error"; message: string };

export function HealthStatus() {
  const [state, setState] = useState<HealthState>({ kind: "loading" });

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    setState({ kind: "loading" });
    try {
      const data = await fetchHealth(signal);
      setState({ kind: "ok", data });
    } catch (error) {
      if (signal?.aborted) {
        return;
      }
      const message =
        error instanceof Error ? error.message : "Unable to reach API";
      setState({ kind: "error", message });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  return (
    <section className={styles.card} aria-labelledby="api-status-heading">
      <div className={styles.header}>
        <h2 id="api-status-heading" className={styles.title}>
          Backend API Status
        </h2>
        {state.kind === "loading" && (
          <span className={`${styles.badge} ${styles.badgeLoading}`}>
            Checking...
          </span>
        )}
        {state.kind === "ok" && (
          <span className={`${styles.badge} ${styles.badgeOk}`}>Connected</span>
        )}
        {state.kind === "error" && (
          <span className={`${styles.badge} ${styles.badgeError}`}>
            Unreachable
          </span>
        )}
      </div>

      {state.kind === "loading" && (
        <p className={styles.details} role="status">
          Checking API connection at{" "}
          <code className={styles.serviceName}>{API_BASE_URL}/health</code>...
        </p>
      )}

      {state.kind === "ok" && (
        <p className={styles.details} role="status">
          Receiving healthy responses from{" "}
          <code className={styles.serviceName}>{state.data.service}</code>.
        </p>
      )}

      {state.kind === "error" && (
        <div className={styles.errorBox} role="alert">
          <p>
            API is currently unreachable ({state.message}). Make sure the
            FastAPI server is running on{" "}
            <code className={styles.serviceName}>{API_BASE_URL}</code>.
          </p>
          <button
            type="button"
            className={styles.retryButton}
            onClick={() => void checkHealth()}
          >
            Retry
          </button>
        </div>
      )}
    </section>
  );
}
