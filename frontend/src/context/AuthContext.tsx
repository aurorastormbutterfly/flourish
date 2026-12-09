"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { ApiError } from "@/lib/api";
import { clearFreeTextDraft } from "@/lib/freeTextDraftStorage";

import {
  loginUser,
  logoutUser,
  refreshAuthSession,
  registerUser,
  type AuthSession,
  type AuthUser,
  type LoginPayload,
  type RegisterPayload,
} from "@/lib/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

const ACCESS_TOKEN_REFRESH_INTERVAL_MS = 12 * 60 * 1000;

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  skipInitialRefresh?: boolean;
}

export function AuthProvider({
  children,
  skipInitialRefresh = false,
}: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>(
    skipInitialRefresh ? "unauthenticated" : "loading",
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const lastRefreshedAtRef = useRef<number>(0);

  const applySession = useCallback((session: AuthSession): AuthUser => {
    lastRefreshedAtRef.current = Date.now();
    setUser(session.user);
    setAccessToken(session.access_token);
    setStatus("authenticated");
    return session.user;
  }, []);

  const clearSession = useCallback(() => {
    lastRefreshedAtRef.current = 0;
    clearFreeTextDraft();
    setUser(null);
    setAccessToken(null);
    setStatus("unauthenticated");
  }, []);

  useEffect(() => {
    if (skipInitialRefresh) {
      return;
    }

    const controller = new AbortController();

    async function restoreSession() {
      try {
        const session = await refreshAuthSession(controller.signal);
        applySession(session);
      } catch {
        if (!controller.signal.aborted) {
          clearSession();
        }
      }
    }

    void restoreSession();
    return () => controller.abort();
  }, [applySession, clearSession, skipInitialRefresh]);

  useEffect(() => {
    if (status !== "authenticated") {
      return;
    }

    let isMounted = true;

    async function refreshSilently() {
      try {
        const session = await refreshAuthSession();
        if (isMounted) {
          applySession(session);
        }
      } catch (error) {
        if (isMounted && error instanceof ApiError && error.status === 401) {
          clearSession();
        }
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") {
        return;
      }
      const elapsed = Date.now() - lastRefreshedAtRef.current;
      if (elapsed >= ACCESS_TOKEN_REFRESH_INTERVAL_MS) {
        void refreshSilently();
      }
    }

    const intervalId = window.setInterval(
      () => void refreshSilently(),
      ACCESS_TOKEN_REFRESH_INTERVAL_MS,
    );
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [applySession, clearSession, status]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthUser> => {
      const session = await loginUser(payload);
      return applySession(session);
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthUser> => {
      const session = await registerUser(payload);
      return applySession(session);
    },
    [applySession],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutUser();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      accessToken,
      login,
      register,
      logout,
    }),
    [status, user, accessToken, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return context;
}
