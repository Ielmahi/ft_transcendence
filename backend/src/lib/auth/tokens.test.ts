import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyAccessToken, verifyAccessTokenDetails } from "./tokens.ts";

const secret = "token-expiry-tests-only-not-for-production";
const userId = "22222222-2222-4222-8222-222222222222";

async function sign(expiry?: number) {
  const token = new SignJWT({ tokenType: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId);
  if (expiry !== undefined) token.setExpirationTime(expiry);
  return token.sign(new TextEncoder().encode(secret));
}

describe("verified access token expiry", () => {
  beforeEach(() => { vi.stubEnv("JWT_ACCESS_SECRET", secret); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("returns the signed expiry in milliseconds with the verified user ID", async () => {
    const expiry = Math.floor(Date.now() / 1000) + 300;
    const token = await sign(expiry);

    await expect(verifyAccessTokenDetails(token)).resolves.toEqual({
      userId, expiresAt: expiry * 1000
    });
  });

  it("keeps the existing verifier's string return value", async () => {
    const token = await sign(Math.floor(Date.now() / 1000) + 300);

    await expect(verifyAccessToken(token)).resolves.toBe(userId);
  });

  it("rejects a token with no expiry", async () => {
    const token = await sign();

    await expect(verifyAccessTokenDetails(token)).rejects.toMatchObject({
      code: "ERR_JWT_CLAIM_VALIDATION_FAILED"
    });
  });

  it("rejects an expiry that overflows when converted to milliseconds", async () => {
    const token = await sign(Number.MAX_VALUE);

    await expect(verifyAccessTokenDetails(token)).rejects.toMatchObject({
      code: "ERR_JWT_CLAIM_VALIDATION_FAILED"
    });
  });
});
