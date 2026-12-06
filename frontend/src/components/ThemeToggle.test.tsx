import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeToggle } from "./ThemeToggle";

function mockPrefersDarkMode(prefersDark: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" && prefersDark,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("ThemeToggle", () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme;
    document.cookie = "flourish_theme=; path=/; max-age=0";
    mockPrefersDarkMode(false);
  });

  it("initialises from an explicit light preference and toggles to dark", () => {
    render(<ThemeToggle initialTheme="light" />);

    const toggleButton = screen.getByRole("button", { name: /dark theme/i });
    expect(toggleButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggleButton);

    expect(toggleButton).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.cookie).toContain("flourish_theme=dark");
  });

  it("respects the system dark mode preference when no saved preference exists", () => {
    mockPrefersDarkMode(true);

    render(<ThemeToggle initialTheme={null} />);

    const toggleButton = screen.getByRole("button", { name: /dark theme/i });
    expect(toggleButton).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("toggles from dark back to light theme", () => {
    render(<ThemeToggle initialTheme="dark" />);

    const toggleButton = screen.getByRole("button", { name: /dark theme/i });
    expect(toggleButton).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(toggleButton);

    expect(toggleButton).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.cookie).toContain("flourish_theme=light");
  });
});
