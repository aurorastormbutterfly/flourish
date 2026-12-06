"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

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

  const applySession = useCallback((session: AuthSession): AuthUser => {
    setUser(session.user);
    setAccessToken(session.access_token);
    setStatus("authenticated");
    return session.user;
  }, []);

  const clearSession = useCallback(() => {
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
