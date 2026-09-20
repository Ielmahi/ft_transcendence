import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { chatRoutes } from "./routes.ts";

describe("chat message validation", () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = Fastify();
    await app.register(chatRoutes, { prefix: "/api/v1/chat" });
  });

  afterEach(async () => { await app.close(); });

  it.each([
    {},
    { text: "" },
    { text: " \t\n " },
    { text: 42 },
    { text: null },
    { text: false },
    { text: [] },
    { text: {} },
    null,
  ])("rejects invalid message body %j", async (body) => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/chat/messages",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify(body),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_MESSAGE");
  });

  it("rejects a missing request body", async () => {
    const response = await app.inject({ method: "POST", url: "/api/v1/chat/messages" });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_MESSAGE");
  });

  it("accepts text and removes surrounding whitespace", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/chat/messages",
      payload: { text: "  Hello from Boxee!  " },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ received: "Hello from Boxee!" });
  });
});
