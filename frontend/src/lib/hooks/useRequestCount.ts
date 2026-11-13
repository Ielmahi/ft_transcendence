import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { countBookings } from "../api/bookings";
import { bookingIdOf } from "../notifications/describe";
import { useNotifications } from "../notifications/NotificationsProvider";

export function useRequestCount(enabled: boolean): number {
  const { subscribe } = useNotifications();
  const { pathname, search } = useLocation();
  const [count, setCount] = useState(0);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    return subscribe((change) => {
      if (change.type === "created" && bookingIdOf(change.notification)) setVersion((n) => n + 1);
    });
  }, [enabled, subscribe]);

  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    let current = true;
    countBookings("provider", "requested").then(
      (total) => current && setCount(total),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [enabled, version, pathname, search]);

  return count;
}
