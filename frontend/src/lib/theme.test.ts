import { describe, expect, it } from "vitest";

import {
  applyThemeToDocument,
  parseThemePreference,
  persistThemeCookie,
  resolveInitialTheme,
} from "./theme";

describe("theme helpers", () => {
  it("parses valid theme values and rejects unknown values", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("sepia")).toBeNull();
    expect(parseThemePreference(undefined)).toBeNull();
    expect(parseThemePreference(null)).toBeNull();
  });

  it("prefers an explicit saved theme over the system preference", () => {
    expect(resolveInitialTheme("light", true)).toBe("light");
    expect(resolveInitialTheme("dark", false)).toBe("dark");
  });

  it("falls back to the system preference when no saved theme exists", () => {
    expect(resolveInitialTheme(null, true)).toBe("dark");
    expect(resolveInitialTheme(null, false)).toBe("light");
  });

  it("applies the theme to the root html element", () => {
    applyThemeToDocument("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");

    applyThemeToDocument("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("persists the selected theme in a cookie", () => {
    persistThemeCookie("dark");
    expect(document.cookie).toContain("flourish_theme=dark");
  });
});
