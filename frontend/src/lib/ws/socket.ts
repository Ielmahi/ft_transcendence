import { refreshAccessToken } from "../api/client";
import { getAccessToken } from "../api/token";

type Options = {
  path: string;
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
      }
    };
    current.onclose = (event) => {
      if (socket === current) socket = null;
      if (stopped) return;
      if (event.code === 1008) {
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
    if (current.readyState === WebSocket.CONNECTING) current.onopen = () => current.close(1000);
    else current.close(1000);
  };
}
