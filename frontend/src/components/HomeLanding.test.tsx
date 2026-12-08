import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/context/AuthContext";
import { HomeLanding } from "./HomeLanding";

describe("HomeLanding", () => {
  it("shows Create an account and Sign in links for signed-out visitors without dev health checks", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Refresh token missing" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <AuthProvider>
        <HomeLanding />
      </AuthProvider>,
    );

    expect(
      await screen.findByRole("link", { name: /create an account/i }),
    ).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.queryByText(/backend status/i)).toBeNull();
  });

  it("greets signed-in users by first name with Check in and Dashboard links instead of auth links", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: "refreshed-access-token",
          token_type: "bearer",
          user: {
            id: "00000000-0000-0000-0000-000000000001",
            email: "test-user@example.com",
            full_name: "Fern Leigh",
            created_at: "2026-12-06T12:00:00Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <AuthProvider>
        <HomeLanding />
      </AuthProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: /^welcome back, fern$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^check in$/i }),
    ).toHaveAttribute("href", "/checkin");
    expect(
      screen.getByRole("link", { name: /^dashboard$/i }),
    ).toHaveAttribute("href", "/dashboard");
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /create an account/i })).toBeNull();
  });
});
