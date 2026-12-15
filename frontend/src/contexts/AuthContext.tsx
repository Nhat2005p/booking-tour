import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { tokenStorage } from '../lib/api';
import { authService } from '../services/auth.service';
import { favoritesService } from '../services/commerce.service';
import { usersService } from '../services/users-categories.service';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  favoriteIds: Set<number>;
  refreshUser: () => Promise<void>;
  refreshFavorites: () => Promise<void>;
  toggleFavorite: (tourId: number) => Promise<boolean>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());

  const refreshFavorites = useCallback(async () => {
    if (!tokenStorage.getAccessToken()) {
      setFavoriteIds(new Set());
      return;
    }
    try {
      const res = await favoritesService.listMe({ page: 1, limit: 100 });
      setFavoriteIds(new Set(res.data.map((item) => Number(item.tourId))));
    } catch {
      setFavoriteIds(new Set());
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!tokenStorage.getAccessToken()) {
      setUser(null);
      setFavoriteIds(new Set());
      setLoading(false);
      return;
    }
    try {
      const me = await usersService.getMe();
      setUser(me);
      await refreshFavorites();
    } catch {
      tokenStorage.clear();
      setUser(null);
      setFavoriteIds(new Set());
    } finally {
      setLoading(false);
    }
  }, [refreshFavorites]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const res = await authService.login({ email, password });
      tokenStorage.setTokens(res.accessToken, res.refreshToken);
      const me = await usersService.getMe().catch(() => res.user);
      setUser(me);
      await refreshFavorites();
      return me;
    },
    [refreshFavorites],
  );

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      await authService.logout(refreshToken);
    } catch {
      // Clear local session even if backend token already expired
    } finally {
      tokenStorage.clear();
      setUser(null);
      setFavoriteIds(new Set());
    }
  }, []);

  const toggleFavorite = useCallback(async (tourId: number): Promise<boolean> => {
    const res = await favoritesService.toggle(tourId);
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (res.favorited) {
        next.add(Number(tourId));
      } else {
        next.delete(Number(tourId));
      }
      return next;
    });
    return res.favorited;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        favoriteIds,
        refreshUser,
        refreshFavorites,
        toggleFavorite,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

