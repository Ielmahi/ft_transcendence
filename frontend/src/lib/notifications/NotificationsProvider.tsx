import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "../api/notifications";
import { useAuth } from "../auth/AuthProvider";
import { connectNotifications } from "../ws/notifications";

/* The unread count and the live feed, shared by the header bell and the
   /notifications page, so marking something read in one updates the other.
   The count comes from the server (unreadTotal), never from adding up what
   this tab happened to see. */

/* What the lists hear: a new notification on top, or one to take away (a
   friend request that was cancelled). */
export type NotificationChange =
  | { type: "created"; notification: AppNotification }
  | { type: "deleted"; id: string };

type Listener = (change: NotificationChange) => void;

type NotificationsContextValue = {
  unread: number;
  /* Called for each live change: the page and the open bell panel put a new
     one at the top of their list, and drop a deleted one. */
  subscribe: (listener: Listener) => () => void;
  markRead: (notification: AppNotification) => Promise<void>;
  markAllRead: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function useNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error("useNotifications must be used inside <NotificationsProvider>");
  return value;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [unread, setUnread] = useState(0);
  const listeners = useRef(new Set<Listener>());

  const refresh = useCallback(async () => {
    try {
      setUnread((await getNotifications({ limit: 1 })).unreadTotal);
    } catch {
      /* the badge keeps its last value */
    }
  }, []);

  /* Logged in: read the count, then listen. Logged out: nothing to show. */
  useEffect(() => {
    if (!userId) {
      setUnread(0);
      return;
    }
    void refresh();
    return connectNotifications(userId, {
      onCreated: (notification) => {
        setUnread((n) => n + 1);
        listeners.current.forEach((listener) => listener({ type: "created", notification }));
      },
      /* Unread or not, we can't tell from the id alone: the server says. */
      onDeleted: (id) => {
        void refresh();
        listeners.current.forEach((listener) => listener({ type: "deleted", id }));
      },
      /* Back online after a drop: the count may have changed meanwhile. */
      onReconnect: () => void refresh(),
    });
  }, [userId, refresh]);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  /* The badge drops at once; if the server refuses, the real count comes back. */
  const markRead = useCallback(
    async (notification: AppNotification) => {
      if (notification.readAt) return;
      setUnread((n) => Math.max(0, n - 1));
      try {
        await markNotificationRead(notification.id);
      } catch {
        await refresh();
      }
    },
    [refresh],
  );

  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead();
    setUnread(0);
  }, []);

  const value = useMemo(() => ({ unread, subscribe, markRead, markAllRead }), [unread, subscribe, markRead, markAllRead]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
