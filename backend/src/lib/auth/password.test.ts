import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, needsRehash } from "./password.ts";

describe("password hashing", () => {
  it("verifies a correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword(hash, "correct horse battery staple")).toBe(true);
    expect(await verifyPassword(hash, "wrong")).toBe(false);
  });

  it("produces a different hash each time", async () => {
    const [a, b] = await Promise.all([hashPassword("same"), hashPassword("same")]);
    expect(a).not.toBe(b);
  });

  it("uses argon2id and does not need an immediate rehash", async () => {
    const hash = await hashPassword("x");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(needsRehash(hash)).toBe(false);
  });

  it("rejects a malformed hash instead of throwing", async () => {
    expect(await verifyPassword("not-a-hash", "x")).toBe(false);
  });
});
