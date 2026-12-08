import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/context/AuthContext";
import { DashboardShell } from "./DashboardShell";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: replaceMock,
    replace: replaceMock,
  }),
}));

describe("DashboardShell", () => {
  beforeEach(() => {
    replaceMock.mockReset();
  });

  it("redirects unauthenticated visitors to /login when refresh fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Refresh token missing" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <AuthProvider>
        <DashboardShell />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login");
    });
  });

  it("restores the session, shows today's log by default, and switches to dashboard history", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "refreshed-access-token",
            token_type: "bearer",
            user: {
              id: "00000000-0000-0000-0000-000000000001",
              email: "test-user@example.com",
              full_name: "Test User",
              created_at: "2026-12-06T12:00:00Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "00000000-0000-0000-0000-000000000099",
                recorded_at: "2026-12-06T09:00:00Z",
                episode_status: "migraine",
                pain_severity: 7,
                sleep_hours: 5.5,
                cycle_day: 25,
                episode_details: {
                  with_aura: true,
                  nausea: true,
                  vomiting: false,
                  medication_taken: true,
                  medications: [
                    {
                      category: "triptan",
                      name: "Sumatriptan",
                      dose: "50mg",
                      responsive: true,
                    },
                  ],
                },
                custom_fields: { water_litres: 1.5 },
                raw_text: null,
                source: "manual",
                created_at: "2026-12-06T09:00:00Z",
              },
            ],
            suggested_cycle_day: 25,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    render(
      <AuthProvider>
        <DashboardShell activeView="checkin" />
      </AuthProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: /^welcome, test$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /today's log/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^check in$/i }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: /^dashboard$/i }),
    ).toHaveAttribute("href", "/dashboard");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("renders full check-in history and time-range filters on the dashboard view", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "refreshed-access-token",
            token_type: "bearer",
            user: {
              id: "00000000-0000-0000-0000-000000000001",
              email: "test-user@example.com",
              full_name: "Test User",
              created_at: "2026-12-06T12:00:00Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "00000000-0000-0000-0000-000000000099",
                recorded_at: "2026-12-06T09:00:00Z",
                episode_status: "migraine",
                pain_severity: 7,
                sleep_hours: 5.5,
                cycle_day: 25,
                episode_details: {
                  with_aura: true,
                  nausea: true,
                  vomiting: false,
                  medication_taken: true,
                  medications: [
                    {
                      category: "triptan",
                      name: "Sumatriptan",
                      dose: "50mg",
                      responsive: true,
                    },
                  ],
                },
                custom_fields: { water_litres: 1.5 },
                raw_text: null,
                source: "manual",
                created_at: "2026-12-06T09:00:00Z",
              },
            ],
            suggested_cycle_day: 25,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    render(
      <AuthProvider>
        <DashboardShell activeView="dashboard" />
      </AuthProvider>,
    );

    expect(await screen.findByText("Migraine (7/10)")).toBeInTheDocument();
    expect(screen.getByText(/with aura/i)).toBeInTheDocument();
    expect(screen.getByText(/sumatriptan 50mg helped/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^this week$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^dashboard$/i }),
    ).toHaveAttribute("aria-current", "page");
  });
});
