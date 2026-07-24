import { createContext, useContext, useState, useEffect, useCallback } from "react";
import API from "../services/api";
import { useAuth } from "./AuthContext";

/*
  ThemeContext

  Owns two related but independent preferences: light/dark theme and
  accent color. Previously both were cosmetic — SettingsPage kept its
  own local state that only got written to the backend on Save, and
  nothing actually read `accent_color` anywhere in the UI (every
  button/highlight was hardcoded to indigo), so picking a different
  accent visibly did nothing. This context replaces both: one source
  of truth per preference, applied live via CSS on <html> — a
  `data-theme` attribute for theme.css's [data-theme="..."] blocks,
  and an inline `--accent` custom property that theme.css's
  color-mix()-based --accent-* variables derive from.

  Persistence, for both preferences:
  - Always mirrored to localStorage, so they survive refreshes and
    apply instantly on pages before any API call resolves (landing,
    login, signup).
  - For logged-in users, also mirrored to their account via
    /auth/settings, so the choice follows them to another device.
*/

const ThemeContext = createContext(null);
const THEME_KEY = "placement_assistant_theme";
const ACCENT_KEY = "placement_assistant_accent";
const DEFAULT_ACCENT = "#6366f1";

function getInitialTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === "light" || stored === "dark" ? stored : "dark";
}

function getInitialAccent() {
  return localStorage.getItem(ACCENT_KEY) || DEFAULT_ACCENT;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [accent, setAccentState] = useState(getInitialAccent);
  const auth = useAuth();

  // Reflect theme onto <html data-theme="..."> so theme.css's
  // [data-theme="dark"|"light"] selectors take effect.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // Reflect accent onto <html style="--accent: ...">. theme.css's
  // --accent-hover/--accent-active-*/--accent-gradient variables are
  // all color-mix() derivations of this one value, so every accent
  // choice automatically gets matching hover/active/gradient shades.
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", accent);
    localStorage.setItem(ACCENT_KEY, accent);
  }, [accent]);

  // When a user logs in (or the app restores their session), adopt
  // their saved account preferences once, so choices made on another
  // device follow them here too.
  useEffect(() => {
    if (auth?.user?.theme === "dark" || auth?.user?.theme === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing an external source (account preference) into local state, not derived data
      setThemeState(auth.user.theme);
    }
    if (auth?.user?.accent_color) {
      setAccentState(auth.user.accent_color);
    }
    // Only on user identity change, not every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.user?.id]);

  const setTheme = useCallback((next) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  const setAccent = useCallback((next) => {
    setAccentState(next);
  }, []);

  // Persists the current theme to the account, for logged-in users.
  // Best-effort — a failed save shouldn't revert the live UI, since
  // the person can already see and use the new theme locally.
  const persistTheme = useCallback(async (next) => {
    if (!auth?.isAuthenticated) return;
    try {
      const res = await API.patch("/auth/settings", { theme: next });
      auth.updateUser?.({ theme: next, accent_color: res.data?.user?.accent_color ?? auth.user?.accent_color });
    } catch {
      // Silently ignore — local theme still applies via localStorage.
    }
  }, [auth]);

  // Persists the current accent color to the account, for logged-in
  // users. Same best-effort behavior as persistTheme.
  const persistAccent = useCallback(async (next) => {
    if (!auth?.isAuthenticated) return;
    try {
      const res = await API.patch("/auth/settings", { accent_color: next });
      auth.updateUser?.({ accent_color: next, theme: res.data?.user?.theme ?? auth.user?.theme });
    } catch {
      // Silently ignore — local accent still applies via localStorage.
    }
  }, [auth]);

  const value = { theme, setTheme, toggleTheme, persistTheme, accent, setAccent, persistAccent };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}