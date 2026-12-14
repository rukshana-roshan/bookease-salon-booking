"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "@/lib/api";
import type { AuthResponse, User } from "@/lib/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { fullName: string; email: string; password: string; phone?: string }) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On first load, if a token is saved, ask the API who it belongs to.
  useEffect(() => {
    const restore = async (): Promise<User | null> => {
      if (!getToken()) return null;
      try {
        return await api<User>("/api/auth/me");
      } catch {
        setToken(null);
        return null;
      }
    };
    restore().then((u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  const handleAuth = useCallback((res: AuthResponse) => {
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string) =>
      handleAuth(await api<AuthResponse>("/api/auth/login", { method: "POST", body: { email, password } })),
    [handleAuth],
  );

  const register = useCallback(
    async (data: { fullName: string; email: string; password: string; phone?: string }) =>
      handleAuth(await api<AuthResponse>("/api/auth/register", { method: "POST", body: data })),
    [handleAuth],
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
