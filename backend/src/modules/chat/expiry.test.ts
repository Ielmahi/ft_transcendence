import { EventEmitter } from "node:events";
import type { WebSocket } from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeSocketOnExpiry } from "./expiry.ts";

describe("chat socket expiry timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-13T12:00:00Z"));
  });
  afterEach(() => { vi.useRealTimers(); });

  function setup(expiresAt: number) {
    const socket = Object.assign(new EventEmitter(), { close: vi.fn() });
    const onExpire = vi.fn();
    closeSocketOnExpiry(socket as unknown as WebSocket, expiresAt, onExpire);
    return { socket, onExpire };
  }

  it("keeps the socket open until expiry, then removes access and closes it", () => {
    const { socket, onExpire } = setup(Date.now() + 1000);
    vi.advanceTimersByTime(999);
    expect(socket.close).not.toHaveBeenCalled();
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(socket.close).toHaveBeenCalledExactlyOnceWith(1008, "Access token expired");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timer when the socket disconnects early", () => {
    const { socket, onExpire } = setup(Date.now() + 60_000);
    socket.emit("close");
    expect(vi.getTimerCount()).toBe(0);

    vi.advanceTimersByTime(60_000);
    expect(onExpire).not.toHaveBeenCalled();
    expect(socket.close).not.toHaveBeenCalled();
  });

  it("does not close long-lived tokens early because of Node's timer limit", () => {
    const maximumDelay = 2_147_483_647;
    const { socket, onExpire } = setup(Date.now() + maximumDelay + 5000);
    vi.advanceTimersByTime(maximumDelay);
    expect(socket.close).not.toHaveBeenCalled();
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(5000);
    expect(socket.close).toHaveBeenCalledExactlyOnceWith(1008, "Access token expired");
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("closes immediately if expiry passed before the handler started", () => {
    const { socket, onExpire } = setup(Date.now());
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(socket.close).toHaveBeenCalledExactlyOnceWith(1008, "Access token expired");
    expect(vi.getTimerCount()).toBe(0);
  });
});
