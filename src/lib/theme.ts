import { useCallback, useEffect, useState } from "react";

export type ThemeId = "classic" | "sap";

export const THEMES: { id: ThemeId; label: string; description: string; themeColor: string }[] = [
  { id: "classic", label: "Gissmatic", description: "Navy and green brand look", themeColor: "#0a1565" },
  { id: "sap", label: "Enterprise", description: "SAP Fiori style, calm and dense", themeColor: "#ffffff" },
];

const STORAGE_KEY = "gissmatic-theme";
const THEME_EVENT = "gissmatic-theme-change";

function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

export function getStoredTheme(): ThemeId {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isThemeId(v) ? v : "classic";
  } catch {
    return "classic";
  }
}

/**
 * Sets the theme on <html> (index.html does the same before first paint) and, unless
 * persist is false, remembers it on this device.
 */
export function applyTheme(theme: ThemeId, persist = true) {
  const root = document.documentElement;
  if (theme === "classic") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", THEMES.find((t) => t.id === theme)!.themeColor);
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* private mode: theme still applies for this visit */
    }
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeId>(getStoredTheme);
  // Stay in step when the theme is changed elsewhere (top-bar menu vs. Settings).
  useEffect(() => {
    const onChange = () => setThemeState(getStoredTheme());
    window.addEventListener(THEME_EVENT, onChange);
    return () => window.removeEventListener(THEME_EVENT, onChange);
  }, []);
  const setTheme = useCallback((next: ThemeId) => {
    applyTheme(next);
    setThemeState(next);
  }, []);
  return { theme, setTheme };
}

/** The theme currently on <html>, kept in sync when it changes (for things CSS can't reach, like JS motion). */
export function useActiveTheme(): ThemeId {
  const read = () => (document.documentElement.getAttribute("data-theme") === "sap" ? "sap" : "classic");
  const [active, setActive] = useState<ThemeId>(read);
  useEffect(() => {
    const onChange = () => setActive(read());
    window.addEventListener(THEME_EVENT, onChange);
    return () => window.removeEventListener(THEME_EVENT, onChange);
  }, []);
  return active;
}
