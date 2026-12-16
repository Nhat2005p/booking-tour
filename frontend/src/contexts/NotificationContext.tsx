import { Bell, X } from 'lucide-react';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiClient, tokenStorage } from '../lib/api';
import { useAuth } from './AuthContext';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  bookingId?: number;
  bookingCode?: string;
  scheduleId?: number;
  createdAt: string;
  read: boolean;
}

interface NotificationContextValue {
  connected: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextValue>({
  connected: false,
  notifications: [],
  unreadCount: 0,
  markRead: () => {},
  markAllRead: () => {},
  clearAll: () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeToast, setActiveToast] = useState<NotificationItem | null>(null);

  useEffect(() => {
    if (!user) {
      setConnected(false);
      setNotifications([]);
      setActiveToast(null);
      return;
    }

    const token = tokenStorage.getAccessToken();
    if (!token) return;

    let cancelled = false;

    // Hydrate persisted notifications from backend so history & read state survive reload
    void apiClient
      .get<{ data: NotificationItem[]; unreadCount: number }>('/notifications', {
        params: { limit: 30 },
      })
      .then(({ data }) => {
        if (!cancelled && Array.isArray(data?.data)) {
          setNotifications((prev) => {
            const byId = new Map<string, NotificationItem>();
            for (const item of data.data) byId.set(item.id, item);
            for (const item of prev) {
              if (!byId.has(item.id)) byId.set(item.id, item);
            }
            return Array.from(byId.values())
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .slice(0, 30);
          });
        }
      })
      .catch(() => {
        // Keep current notifications if backend endpoint is temporarily unavailable
      });

    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    let socketUrl = '/notifications';
    if (/^https?:\/\//i.test(apiBase)) {
      try {
        socketUrl = `${new URL(apiBase).origin}/notifications`;
      } catch {
        socketUrl = '/notifications';
      }
    }

    const socket: Socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('notification', (payload: Omit<NotificationItem, 'read'>) => {
      const item: NotificationItem = { ...payload, read: false };
      setNotifications((prev) => {
        if (prev.some((existing) => existing.id === item.id)) {
          return prev;
        }
        return [item, ...prev].slice(0, 30);
      });
      setActiveToast(item);
    });

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [user]);

  useEffect(() => {
    if (!activeToast) return;
    const timer = setTimeout(() => setActiveToast(null), 6000);
    return () => clearTimeout(timer);
  }, [activeToast]);

  const markRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    void apiClient.patch(`/notifications/${encodeURIComponent(id)}/read`).catch(() => {});
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void apiClient.patch('/notifications/read-all').catch(() => {});
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
    void apiClient.delete('/notifications').catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{ connected, notifications, unreadCount, markRead, markAllRead, clearAll }}
    >
      {children}

      {activeToast && (
        <div className="shadow-popover fixed bottom-5 right-5 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-navy-900 bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-navy-900">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                <Bell className="h-4 w-4" />
              </span>
              <p className="font-heading text-sm font-semibold">{activeToast.title}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              aria-label="Đóng thông báo"
              className="text-muted hover:text-navy-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-body">{activeToast.message}</p>
        </div>
      )}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
