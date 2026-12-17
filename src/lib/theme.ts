/** Light or dark mode, chosen by each person with the toggle in the side menu. */
export type Theme = "light" | "dark";

/** Kept in a cookie so the server renders the right colours on the first paint. */
export const THEME_COOKIE = "theme";

export function parseTheme(value: string | undefined): Theme {
  return value === "dark" ? "dark" : "light";
}
