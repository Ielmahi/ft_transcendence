import { useCallback, useEffect, useState } from "react";
import { getFriendRequests, getFriends } from "../api/friends";

export type FriendLink = "friends" | "pending";

export function useFriendLinks(enabled: boolean) {
  const [links, setLinks] = useState<Map<string, FriendLink>>(() => new Map());

  useEffect(() => {
    if (!enabled) {
      setLinks(new Map());
      return;
    }
    let current = true;
    Promise.all([getFriends(), getFriendRequests()]).then(
      ([friends, requests]) => {
        if (!current) return;
        const next = new Map<string, FriendLink>();
        for (const friend of friends.data) next.set(friend.id, "friends");
        for (const request of requests.outgoing) next.set(request.to.id, "pending");
        for (const request of requests.incoming) next.set(request.from.id, "pending");
        setLinks(next);
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [enabled]);

  const mark = useCallback((userId: string, link: FriendLink) => {
    setLinks((previous) => new Map(previous).set(userId, link));
  }, []);

  return { links, mark };
}
