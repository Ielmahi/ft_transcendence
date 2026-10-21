import { refreshAccessToken } from "../api/client";
import { getAccessToken } from "../api/token";

/* One live connection to the server (chat of a booking, or notifications),
   with the rules both need, in one place:

   - the access token goes in the protocol list ["chat", "auth.<token>"],
     never in the URL: URLs end up in server logs and browser history;
   - the server closes with 1008 when the token expires: we get a new one
     and reconnect at once;
   - any other drop (server restart, network): we reconnect after a short
     wait that grows each time (1 s, 2 s, 4 s… up to 30 s);
   - after a reconnection, onReconnect lets the screen reload what it may
     have missed while offline (live delivery is best effort).

   Returns the function that closes the connection for good. */

type Options = {
  path: string; // "/ws/notifications", "/ws/chat/bookings/<id>"
  protocol: "chat" | "notifications";
  onEvent: (event: { type?: string } & Record<string, unknown>) => void;
  onReconnect?: () => void;
};

const MAX_DELAY_MS = 30_000;

export function openSocket({ path, protocol, onEvent, onReconnect }: Options): () => void {
  let socket: WebSocket | null = null;
  let stopped = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function connect(isRetry: boolean) {
    /* A retry after a failed handshake may be an expired token: get a fresh
       one first. No session at all: nothing to connect to. */
    let token = isRetry && failures > 0 ? await refreshAccessToken() : getAccessToken();
    if (!token && !isRetry) token = await refreshAccessToken();
    if (stopped) return;
    if (!token) return;

    const url = new URL(path, window.location.href);
    url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const current = new WebSocket(url, [protocol, `auth.${token}`]);
    socket = current;

    current.onopen = () => {
      if (isRetry) onReconnect?.();
      failures = 0;
    };
    current.onmessage = (message) => {
      try {
        onEvent(JSON.parse(String(message.data)));
      } catch {
        /* not JSON: ignored */
      }
    };
    current.onclose = (event) => {
      if (socket === current) socket = null;
      if (stopped) return;
      if (event.code === 1008) {
        /* Token expired or account disabled: a new token reconnects; no new
           token means the session is over, so we stay closed. */
        void refreshAccessToken().then((fresh) => fresh && !stopped && void connect(true));
        return;
      }
      failures += 1;
      const delay = Math.min(MAX_DELAY_MS, 1000 * 2 ** (failures - 1));
      timer = setTimeout(() => void connect(true), delay);
    };
  }

  void connect(false);

  return () => {
    stopped = true;
    clearTimeout(timer);
    const current = socket;
    socket = null;
    if (!current) return;
    /* Closing a socket that is still connecting prints a browser warning:
       let it open, then close it straight away. */
    if (current.readyState === WebSocket.CONNECTING) current.onopen = () => current.close(1000);
    else current.close(1000);
  };
}
