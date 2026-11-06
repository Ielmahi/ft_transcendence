import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import multipart from "@fastify/multipart";

const state = vi.hoisted(() => ({
  avatar: "/uploads/original.png",
  removed: [] as string[],
  failUpdate: false,
  queue: Promise.resolve() as Promise<unknown>,
}));
vi.mock("../../lib/auth/tokens.ts", () => ({ verifyAccessToken: async () => "11111111-1111-4111-8111-111111111111" }));
vi.mock("file-type", () => ({ fileTypeFromBuffer: async () => ({ ext: "png", mime: "image/png" }) }));
vi.mock("node:fs/promises", () => ({
  mkdir: async () => {},
  writeFile: async () => {},
  unlink: async (url: URL) => { state.removed.push(url.pathname.split("/").pop()!); },
}));
vi.mock("../../lib/db.ts", () => ({ db: {
  user: { findUnique: async () => ({ id: "11111111-1111-4111-8111-111111111111", status: "active", avatarPath: "/uploads/original.png" }) },
  $transaction: (callback: (tx: unknown) => Promise<unknown>) => {
    const operation = state.queue.then(() => callback({
      $queryRaw: async () => [{ avatarPath: state.avatar }],
      user: { update: async ({ data }: { data: { avatarPath: string } }) => {
        if (state.failUpdate) throw new Error("Database update failed");
        state.avatar = data.avatarPath;
      } },
    }));
    state.queue = operation.catch(() => {});
    return operation;
  },
} }));
import { userRoutes } from "./routes.ts";
import { authRoutes } from "../auth/routes.ts";

const apps: ReturnType<typeof Fastify>[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map(app => app.close()));
  state.avatar = "/uploads/original.png";
  state.removed = [];
  state.failUpdate = false;
  state.queue = Promise.resolve();
});
async function appWithRoutes() {
  const app = Fastify();
  apps.push(app);
  await app.register(multipart);
  await app.register(userRoutes, { prefix: "/users" });
  await app.register(authRoutes, { prefix: "/auth" });
  return app;
}
function upload(app: ReturnType<typeof Fastify>) {
  return app.inject({ method: "POST", url: "/users/me/avatar",
    headers: { authorization: "Bearer test", "content-type": "multipart/form-data; boundary=avatar" },
    payload: '--avatar\r\nContent-Disposition: form-data; name="file"; filename="image.png"\r\nContent-Type: image/png\r\n\r\nimage\r\n--avatar--\r\n',
  });
}
describe("avatar replacement and name limits", () => {
  it("removes the original and superseded file during overlapping replacements", async () => {
    const app = await appWithRoutes();
    const responses = await Promise.all([upload(app), upload(app)]);
    expect(responses.map(response => response.statusCode)).toEqual([200, 200]);
    expect(state.removed).toHaveLength(2);
    expect(state.removed).toContain("original.png");
    expect(state.removed).not.toContain(state.avatar.split("/").pop());
    const superseded = responses.map(response => response.json().avatarUrl).find(url => url !== state.avatar);
    expect(state.removed).toContain(superseded.split("/").pop());
  });
  it("removes the new file when saving its database reference fails", async () => {
    state.failUpdate = true;
    const response = await upload(await appWithRoutes());
    expect(response.statusCode).toBe(500);
    expect(state.avatar).toBe("/uploads/original.png");
    expect(state.removed).toHaveLength(1);
    expect(state.removed).not.toContain("original.png");
  });
  it("rejects names over 70 characters on registration and profile update", async () => {
    const app = await appWithRoutes();
    const registration = await app.inject({ method: "POST", url: "/auth/register", payload: {
      fullName: "x".repeat(71), email: "test@example.com", password: "test-long-password", role: "customer",
    } });
    const update = await app.inject({ method: "PATCH", url: "/users/me", headers: { authorization: "Bearer test" }, payload: { fullName: "x".repeat(71) } });
    expect(registration.statusCode).toBe(400);
    expect(update.statusCode).toBe(400);
  });
});
