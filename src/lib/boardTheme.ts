const STORAGE_KEY = "gambit.boardTheme.v1";

export type BoardTheme = "sage" | "walnut" | "slate";

export interface BoardThemeOption {
  id: BoardTheme;
  label: string;
  light: string;
  dark: string;
  edge: string;
}

export const BOARD_THEMES: BoardThemeOption[] = [
  {
    id: "sage",
    label: "Sage",
    light: "#e9e2d0",
    dark: "#94a08a",
    edge: "#6f7665",
  },
  {
    id: "walnut",
    label: "Walnut",
    light: "#ead8bb",
    dark: "#9b6e4c",
    edge: "#71513a",
  },
  {
    id: "slate",
    label: "Slate",
    light: "#dde3e0",
    dark: "#6c7c82",
    edge: "#4b5a60",
  },
];

export function boardThemeOption(id: BoardTheme): BoardThemeOption {
  return BOARD_THEMES.find((theme) => theme.id === id) ?? BOARD_THEMES[0];
}

export function readBoardTheme(): BoardTheme {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "sage" || stored === "walnut" || stored === "slate") {
      return stored;
    }
  } catch {
    // Fall through to the default theme.
  }
  return "sage";
}

export function writeBoardTheme(theme: BoardTheme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Theme choice is a convenience; the board still works without storage.
  }
}
