import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.ts";

describe("http surface", () => {
  let app: FastifyInstance;

  beforeAll(async () => { app = await buildApp(); await app.ready(); });
  afterAll(async () => { await app.close(); });

  it("answers /health with each dependency reported separately", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    const body = res.json();
    expect([200, 503]).toContain(res.statusCode);
    expect(body).toHaveProperty("db");
    expect(body).toHaveProperty("vault");
  });

  it("serves the versioned api", async () => {
    const res = await app.inject({ method: "GET", url: "/api/v1/ping" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ pong: true });
  });

  it.each(["GET", "POST"] as const)("registers chat %s and requires authentication", async method => {
    const res = await app.inject({
      method,
      url: "/api/v1/chat/bookings/11111111-1111-4111-8111-111111111111/messages"
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe("UNAUTHORIZED");
  });

  it("returns the contract error shape for an unknown path", async () => {
    const res = await app.inject({ method: "GET", url: "/nope" });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toHaveProperty("code", "NOT_FOUND");
  });

  it("registers the chat WebSocket route and requires authentication", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/ws/chat/bookings/11111111-1111-4111-8111-111111111111"
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe("UNAUTHORIZED");
    expect(app.websocketServer.clients.size).toBe(0);
  });
});
