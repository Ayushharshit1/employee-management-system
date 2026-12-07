import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth';
import {
  clearAuthTokens,
  getAccessToken,
  registerUnauthorizedHandler,
} from '../api/client';
import type { RoleName, UserSummary } from '../types/api';

interface AuthContextValue {
  user: UserSummary | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  isHr: boolean;
  isPrivileged: boolean;
  hasAnyRole: (roles: RoleName[]) => boolean;
  login: (email: string, password: string) => Promise<UserSummary>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getAccessToken()));

  const clearSession = useCallback(() => {
    clearAuthTokens();
    setUser(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    if (getAccessToken()) {
      void refreshUser();
    } else {
      setIsLoading(false);
    }
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const authData = await authApi.login({ email, password });
    setUser(authData.user);
    return authData.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const hasAnyRole = useCallback(
    (roles: RoleName[]) => {
      if (!user) return false;
      return roles.some((r) => user.roles.includes(r));
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(() => {
    const isAdmin = Boolean(user?.roles.includes('ROLE_ADMIN'));
    const isHr = Boolean(user?.roles.includes('ROLE_HR'));
    return {
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      isAdmin,
      isHr,
      isPrivileged: isAdmin || isHr,
      hasAnyRole,
      login,
      logout,
      refreshUser,
    };
  }, [user, isLoading, hasAnyRole, login, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
