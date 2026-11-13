import { useCallback, useEffect, useRef, useState } from "react";
import { getConversations, type Conversation } from "../api/chat";
import { useNotifications } from "../notifications/NotificationsProvider";

export type Inbox = {
  items: Conversation[] | null;
  failed: boolean;
  waiting: number;
  reload: () => void;
};

export function useInbox(enabled: boolean): Inbox {
  const { subscribeChat } = useNotifications();
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);
  const again = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) {
      again.current = true;
      return;
    }
    loading.current = true;
    try {
      do {
        again.current = false;
        try {
          setItems((await getConversations()).conversations);
          setFailed(false);
        } catch {
          setFailed(true);
        }
      } while (again.current);
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setItems(null);
      setFailed(false);
      return;
    }
    void load();
    return subscribeChat(() => void load());
  }, [enabled, load, subscribeChat]);

  const reload = useCallback(() => {
    if (enabled) void load();
  }, [enabled, load]);

  const waiting = items?.filter((c) => c.unreadCount > 0).length ?? 0;

  return { items, failed, waiting, reload };
}
