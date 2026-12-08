import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/context/AuthContext";
import { AppHeader } from "./AppHeader";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    push: replaceMock,
    replace: replaceMock,
  }),
}));

describe("AppHeader", () => {
  beforeEach(() => {
    replaceMock.mockReset();
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });

  it("hides duplicate Dashboard link and puts theme toggle and Sign out inside the Settings menu", async () => {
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
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    render(
      <AuthProvider>
        <AppHeader initialTheme="light" />
      </AuthProvider>,
    );

    const settingsButton = await screen.findByRole("button", {
      name: /settings/i,
    });
    expect(screen.queryByRole("link", { name: /^dashboard$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /sign out/i })).toBeNull();

    fireEvent.click(settingsButton);

    expect(
      screen.getByRole("button", { name: /dark theme/i }),
    ).toBeInTheDocument();
    const signOutButton = await screen.findByRole("button", {
      name: /sign out/i,
    });

    fireEvent.click(signOutButton);

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login");
    });
  });
});
