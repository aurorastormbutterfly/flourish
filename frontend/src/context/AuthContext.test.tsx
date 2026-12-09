import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import * as authLib from "@/lib/auth";
import { AuthProvider, useAuth } from "./AuthContext";

const TWELVE_MINUTES_MS = 12 * 60 * 1000;

const TEST_USER: authLib.AuthUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "test@example.com",
  full_name: "Test User",
  created_at: "2026-12-09T12:00:00Z",
};

function makeSession(accessToken: string): authLib.AuthSession {
  return {
    access_token: accessToken,
    token_type: "bearer",
    user: TEST_USER,
  };
}

function SessionProbe() {
  const { status, accessToken } = useAuth();
  return (
    <div>
      <span data-testid="auth-status">{status}</span>
      <span data-testid="access-token">{accessToken ?? "none"}</span>
    </div>
  );
}

describe("AuthProvider silent session refresh", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("refreshes the access token on the 12-minute interval", async () => {
    vi.useFakeTimers();
    const refreshSpy = vi
      .spyOn(authLib, "refreshAuthSession")
      .mockResolvedValueOnce(makeSession("initial-token"))
      .mockResolvedValueOnce(makeSession("refreshed-token"));

    render(
      <AuthProvider>
        <SessionProbe />
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId("access-token")).toHaveTextContent("initial-token");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(TWELVE_MINUTES_MS);
    });

    expect(refreshSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("access-token")).toHaveTextContent(
      "refreshed-token",
    );
  });

  it("refreshes when returning to a tab after 12 minutes away", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
    const refreshSpy = vi
      .spyOn(authLib, "refreshAuthSession")
      .mockResolvedValueOnce(makeSession("initial-token"))
      .mockResolvedValueOnce(makeSession("tab-return-token"));

    render(
      <AuthProvider>
        <SessionProbe />
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    vi.setSystemTime(new Date("2026-12-09T12:20:00Z"));
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });

    expect(refreshSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("access-token")).toHaveTextContent(
      "tab-return-token",
    );
  });

  it("skips visibility refresh when less than 12 minutes have passed", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
    const refreshSpy = vi
      .spyOn(authLib, "refreshAuthSession")
      .mockResolvedValueOnce(makeSession("initial-token"));

    render(
      <AuthProvider>
        <SessionProbe />
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    vi.setSystemTime(new Date("2026-12-09T12:02:00Z"));
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("access-token")).toHaveTextContent("initial-token");
  });

  it("clears the session if a silent refresh returns 401", async () => {
    vi.useFakeTimers();
    vi.spyOn(authLib, "refreshAuthSession")
      .mockResolvedValueOnce(makeSession("initial-token"))
      .mockRejectedValueOnce(new ApiError("Refresh token expired", 401));

    render(
      <AuthProvider>
        <SessionProbe />
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId("auth-status")).toHaveTextContent("authenticated");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(TWELVE_MINUTES_MS);
    });

    expect(screen.getByTestId("auth-status")).toHaveTextContent(
      "unauthenticated",
    );
    expect(screen.getByTestId("access-token")).toHaveTextContent("none");
  });
});
