import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HealthStatus } from "./HealthStatus";

describe("HealthStatus", () => {
  it("shows connected state when the backend health endpoint returns ok", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "ok", service: "flourish-api" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(<HealthStatus />);

    expect(screen.getByText(/checking api connection/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/connected/i)).toBeInTheDocument();
    });
    expect(screen.getByText("flourish-api")).toBeInTheDocument();
  });

  it("shows an error state and retries when the backend is unreachable", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "ok", service: "flourish-api" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<HealthStatus />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/unreachable/i);
    });

    const retryButton = screen.getByRole("button", { name: /retry/i });
    retryButton.click();

    await waitFor(() => {
      expect(screen.getByText(/connected/i)).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("shows an error state when the backend responds with a non-ok HTTP status", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Service unavailable", { status: 503 }),
    );

    render(<HealthStatus />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/status 503/i);
    });
  });
});
