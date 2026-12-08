import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/context/AuthContext";
import { getOAuthErrorMessage, GOOGLE_SIGN_IN_URL } from "@/lib/auth";
import { AuthForm } from "./AuthForm";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: pushMock,
  }),
}));

function renderWithAuth(mode: "login" | "register") {
  return render(
    <AuthProvider skipInitialRefresh>
      <AuthForm mode={mode} />
    </AuthProvider>,
  );
}

describe("AuthForm", () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it("submits login credentials and navigates to the check-in page on success", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: "test-access-token",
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
    );

    renderWithAuth("login");

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "test-user@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "test-password-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/checkin");
    });
  });

  it("displays an accessible alert when login fails with invalid credentials", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Invalid email or password" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderWithAuth("login");

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "test-user@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/invalid email or password/i);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("validates minimum password length before calling the API during registration", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    renderWithAuth("register");

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: "Test User" },
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "test-user@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/at least 8 characters/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("toggles password visibility with an accessible pressed state", () => {
    renderWithAuth("login");

    const passwordInput = screen.getByLabelText(/^password$/i);
    const toggleButton = screen.getByRole("button", { name: /show password/i });

    expect(passwordInput).toHaveAttribute("type", "password");
    expect(toggleButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggleButton);

    expect(passwordInput).toHaveAttribute("type", "text");
    expect(toggleButton).toHaveAttribute("aria-pressed", "true");
  });

  it("renders a Continue with Google link pointing to the backend OAuth start endpoint", () => {
    renderWithAuth("login");

    const googleLink = screen.getByRole("link", {
      name: /continue with google/i,
    });
    expect(googleLink).toHaveAttribute("href", GOOGLE_SIGN_IN_URL);
  });

  it("displays an accessible alert when an OAuth initial error is provided", () => {
    render(
      <AuthProvider skipInitialRefresh>
        <AuthForm mode="login" initialError="Google sign-in was cancelled." />
      </AuthProvider>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Google sign-in was cancelled.",
    );
  });

  it("maps OAuth error codes to plain-English messages", () => {
    expect(getOAuthErrorMessage("google_cancelled")).toMatch(/cancelled/i);
    expect(getOAuthErrorMessage("google_state_invalid")).toMatch(/expired/i);
    expect(getOAuthErrorMessage("google_auth_failed")).toMatch(
      /unable to sign in/i,
    );
    expect(getOAuthErrorMessage(null)).toBeNull();
  });
});
