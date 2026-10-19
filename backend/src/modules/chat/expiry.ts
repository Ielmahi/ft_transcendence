import type { WebSocket } from "ws";

// Node clamps longer timeout delays to 1 ms. Wait in chunks for long-lived tokens.
const MAX_TIMEOUT_MS = 2_147_483_647;

export function closeSocketOnExpiry(socket: WebSocket, expiresAt: number, onExpire: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  socket.once("close", () => {
    closed = true;
    clearTimeout(timer);
  });

  function checkExpiry() {
    if (closed) return;
    const remaining = expiresAt - Date.now();

    if (!Number.isFinite(remaining) || remaining <= 0) {
      onExpire();
      socket.close(1008, "Access token expired");
      return;
    }

    timer = setTimeout(checkExpiry, Math.min(remaining, MAX_TIMEOUT_MS));
    timer.unref();
  }

  checkExpiry();
}
