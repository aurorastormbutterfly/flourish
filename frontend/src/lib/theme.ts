export type Theme = "light" | "dark";

export const THEME_COOKIE_NAME = "flourish_theme";
const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

export function parseThemePreference(
  rawValue: string | null | undefined,
): Theme | null {
  if (rawValue === "light" || rawValue === "dark") {
    return rawValue;
  }
  return null;
}

export function resolveInitialTheme(
  savedTheme: Theme | null,
  systemPrefersDark: boolean,
): Theme {
  if (savedTheme !== null) {
    return savedTheme;
  }
  return systemPrefersDark ? "dark" : "light";
}

export function getNextTheme(currentTheme: Theme): Theme {
  return currentTheme === "dark" ? "light" : "dark";
}

export function applyThemeToDocument(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function persistThemeCookie(theme: Theme): void {
  document.cookie = `${THEME_COOKIE_NAME}=${theme}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; SameSite=Lax`;
}
