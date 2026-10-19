import { EventEmitter } from "node:events";
import WebSocket from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPresence, type Presence } from "./presence.ts";

class TestSocket extends EventEmitter {
  readonly OPEN = WebSocket.OPEN;
  readyState: number = WebSocket.OPEN;
  ping = vi.fn((_callback?: (error?: Error) => void) => {});
  close = vi.fn((_code?: number, _reason?: string) => {
    this.readyState = WebSocket.CLOSED;
    this.emit("close");
  });
  terminate = vi.fn(() => {
    this.readyState = WebSocket.CLOSED;
    this.emit("close");
  });
  asWebSocket() { return this as unknown as WebSocket; }
}

const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("user presence and heartbeats", () => {
  let presence: Presence;
  let user: { id: string; expiresAt: number };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-16T10:00:00Z"));
    presence = createPresence();
    user = { id: userId, expiresAt: Date.now() + 900000 };
  });
  afterEach(() => {
    presence.close();
    vi.useRealTimers();
  });

  it("starts offline and reports only the connected identity, regardless of UUID case", () => {
    expect(presence.isUserOnline(userId)).toBe(false);
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), { ...user, id: userId.toUpperCase() });
    expect(presence.isUserOnline(userId)).toBe(true);
    expect(presence.isUserOnline(userId.toUpperCase())).toBe(true);
    expect(presence.isUserOnline(otherId)).toBe(false);
  });

  it("keeps a user online until the last tab closes, and releases the heartbeat timer", () => {
    const first = new TestSocket();
    const second = new TestSocket();
    presence.trackConnection(first.asWebSocket(), user);
    presence.trackConnection(second.asWebSocket(), user);
    first.close();
    expect(presence.isUserOnline(userId)).toBe(true);
    second.close();
    expect(presence.isUserOnline(userId)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps responding users online across heartbeat checks", () => {
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), user);
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(30000);
      socket.emit("pong");
      expect(presence.isUserOnline(userId)).toBe(true);
    }
    expect(socket.ping).toHaveBeenCalledTimes(3);
    expect(socket.terminate).not.toHaveBeenCalled();
  });

  it("detects a lost connection within two heartbeat intervals", () => {
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), user);
    vi.advanceTimersByTime(30000);
    expect(presence.isUserOnline(userId)).toBe(true);
    vi.advanceTimersByTime(30000);
    expect(socket.terminate).toHaveBeenCalledOnce();
    expect(presence.isUserOnline(userId)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["throw", "callback"])("marks failed pings offline via %s", mode => {
    const socket = new TestSocket();
    socket.ping.mockImplementation(callback => {
      const error = new Error("Network lost");
      if (mode === "throw") throw error;
      callback?.(error);
    });
    presence.trackConnection(socket.asWebSocket(), user);
    vi.advanceTimersByTime(30000);
    expect(presence.isUserOnline(userId)).toBe(false);
    expect(socket.terminate).toHaveBeenCalledOnce();
  });

  it("rejects expired presence immediately, even before the heartbeat timer runs", () => {
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), { ...user, expiresAt: Date.now() + 1000 });
    vi.setSystemTime(Date.now() + 1000);
    expect(presence.isUserOnline(userId)).toBe(false);
    expect(socket.close).toHaveBeenCalledWith(1008, "Access token expired");
  });

  it("closes expired connections during an idle heartbeat", () => {
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), { ...user, expiresAt: Date.now() + 1000 });
    vi.advanceTimersByTime(30000);
    expect(presence.isUserOnline(userId)).toBe(false);
    expect(socket.close).toHaveBeenCalledWith(1008, "Access token expired");
  });

  it.each([WebSocket.CONNECTING, WebSocket.CLOSING, WebSocket.CLOSED])("does not count a socket in state %s", state => {
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), user);
    socket.readyState = state;
    expect(presence.isUserOnline(userId)).toBe(false);
  });

  it("does not track expired, invalid, or unopened connections", () => {
    presence.trackConnection(new TestSocket().asWebSocket(), { ...user, expiresAt: Date.now() });
    presence.trackConnection(new TestSocket().asWebSocket(), { ...user, expiresAt: Infinity });
    presence.trackConnection(new TestSocket().asWebSocket(), { ...user, id: "invalid" });
    const unopened = new TestSocket();
    unopened.readyState = WebSocket.CONNECTING;
    presence.trackConnection(unopened.asWebSocket(), user);
    expect(presence.isUserOnline(userId)).toBe(false);
    expect(presence.isUserOnline(undefined as unknown as string)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cannot reassign an already tracked socket to a different user", () => {
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), user);
    presence.trackConnection(socket.asWebSocket(), { ...user, id: otherId });
    expect(presence.isUserOnline(userId)).toBe(true);
    expect(presence.isUserOnline(otherId)).toBe(false);
  });

  it("clears state and timers on shutdown and ignores subsequent tracking", () => {
    const socket = new TestSocket();
    presence.trackConnection(socket.asWebSocket(), user);
    presence.close();
    presence.trackConnection(new TestSocket().asWebSocket(), user);
    expect(presence.isUserOnline(userId)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
