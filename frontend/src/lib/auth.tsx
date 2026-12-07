"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, AuthError } from "./api";
import { clearPendingPlatform, readPendingPlatform } from "./pendingPlatform";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      let me = await api.getMe();
      if (me.is_verified) {
        const pending = readPendingPlatform();
        if (pending) {
          const alreadyLinked =
            pending.platform === "chesscom" ? me.chesscom_username : me.lichess_username;
          if (!alreadyLinked) {
            try {
              me = await api.updateMe(
                pending.platform === "chesscom"
                  ? { chesscom_username: pending.username }
                  : { lichess_username: pending.username }
              );
            } catch {
              // Keep pending item in storage so Settings can still prefill it
              setUser(me);
              return;
            }
          }
          clearPendingPlatform();
        }
      }
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      await api.login({ email, password });
      await refresh();
    },
    [refresh]
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore errors on logout
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

// Re-export AuthError for consumers that only import from auth.tsx
export { AuthError };
