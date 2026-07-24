import { createContext, useContext, useState, useEffect, useCallback } from "react";
import API from "../services/api";

const AuthContext = createContext(null);

const TOKEN_KEY = "placement_assistant_token";
const REMEMBER_KEY = "placement_assistant_remember";

function getStoredToken() {
  // Remember-me tokens live in localStorage (persist across browser
  // restarts); session-only tokens live in sessionStorage.
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

function storeToken(token, rememberMe) {
  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(REMEMBER_KEY, "true");
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REMEMBER_KEY);
  }
}

function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REMEMBER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getStoredToken());
  const [loading, setLoading] = useState(true);

  const applyAuthHeader = useCallback((t) => {
    if (t) {
      API.defaults.headers.common["Authorization"] = `Bearer ${t}`;
    } else {
      delete API.defaults.headers.common["Authorization"];
    }
  }, []);

  // On mount, if a token exists, validate it against /auth/me to
  // restore the session. If it's invalid/expired, log out silently.
  useEffect(() => {
    const existing = getStoredToken();
    if (!existing) {
      setLoading(false);
      return;
    }

    applyAuthHeader(existing);
    API.get("/auth/me")
      .then((res) => {
        setUser(res.data.user);
        setToken(existing);
      })
      .catch(() => {
        clearStoredToken();
        applyAuthHeader(null);
        setUser(null);
        setToken(null);
      })
      .finally(() => setLoading(false));
  }, [applyAuthHeader]);

  const login = useCallback(async (email, password, rememberMe = false) => {
    const res = await API.post("/auth/login", { email, password, remember_me: rememberMe });
    const { access_token, user: loggedInUser } = res.data;

    storeToken(access_token, rememberMe);
    applyAuthHeader(access_token);
    setToken(access_token);
    setUser(loggedInUser);

    return loggedInUser;
  }, [applyAuthHeader]);

  const signup = useCallback(async (payload) => {
    const res = await API.post("/auth/signup", payload);
    const { access_token, user: newUser } = res.data;

    storeToken(access_token, false);
    applyAuthHeader(access_token);
    setToken(access_token);
    setUser(newUser);

    return newUser;
  }, [applyAuthHeader]);

  const logout = useCallback(() => {
    clearStoredToken();
    applyAuthHeader(null);
    setToken(null);
    setUser(null);
  }, [applyAuthHeader]);

  // Merges a partial update into the local user object — used after
  // /auth/settings, /auth/profile, etc. succeed, so the navbar,
  // Settings page, and ThemeContext all see the change immediately
  // instead of waiting for a full page reload / re-fetch of /auth/me.
  const updateUser = useCallback((partial) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user,
    login,
    signup,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}