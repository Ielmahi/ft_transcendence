import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "../api/notifications";
import { useAuth } from "../auth/AuthProvider";
import { connectNotifications } from "../ws/notifications";

export type NotificationChange =
  | { type: "created"; notification: AppNotification }
  | { type: "deleted"; id: string };

type Listener = (change: NotificationChange) => void;
type ChatListener = (bookingId: string | null) => void;

type NotificationsContextValue = {
  unread: number;
  presenceVersion: number;
  subscribe: (listener: Listener) => () => void;
  markRead: (notification: AppNotification) => Promise<void>;
  markAllRead: () => Promise<void>;
  markRequestRead: (requestId: string) => Promise<void>;
  subscribeChat: (listener: ChatListener) => () => void;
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
  const [presenceVersion, setPresenceVersion] = useState(0);
  const listeners = useRef(new Set<Listener>());
  const chatListeners = useRef(new Set<ChatListener>());

  const refresh = useCallback(async () => {
    try {
      setUnread((await getNotifications({ limit: 1 })).unreadTotal);
    } catch {
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      setUnread(0);
      return;
    }
    void refresh();
    return connectNotifications({
      onCreated: (notification) => {
        setUnread((n) => n + 1);
        listeners.current.forEach((listener) => listener({ type: "created", notification }));
      },
      onDeleted: (id) => {
        void refresh();
        listeners.current.forEach((listener) => listener({ type: "deleted", id }));
      },
      onChatUpdated: (bookingId) => chatListeners.current.forEach((listener) => listener(bookingId)),
      onPresenceChanged: () => setPresenceVersion(version => version + 1),
      onReconnect: () => {
        void refresh();
        chatListeners.current.forEach((listener) => listener(null));
      },
    });
  }, [userId, refresh]);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const subscribeChat = useCallback((listener: ChatListener) => {
    chatListeners.current.add(listener);
    return () => {
      chatListeners.current.delete(listener);
    };
  }, []);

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

  const markRequestRead = useCallback(
    async (requestId: string) => {
      try {
        const { notifications } = await getNotifications({ unread: true, limit: 100 });
        await Promise.all(
          notifications
            .filter((n) => n.type === "friend_request" && n.payload.friendshipId === requestId)
            .map((n) => markRead(n)),
        );
      } catch {
      }
    },
    [markRead],
  );

  const value = useMemo(
    () => ({ unread, presenceVersion, subscribe, markRead, markAllRead, markRequestRead, subscribeChat }),
    [unread, presenceVersion, subscribe, markRead, markAllRead, markRequestRead, subscribeChat],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
