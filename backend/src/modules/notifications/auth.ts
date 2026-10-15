import type { FastifyReply, FastifyRequest } from "fastify";
import { errors } from "jose";
import { z } from "zod";
import { UserStatus } from "../../generated/prisma/index.js";
import { db } from "../../lib/db.ts";
import { verifyAccessToken } from "../../lib/auth/tokens.ts";

export async function requireNotificationUser(request: FastifyRequest, reply: FastifyReply) {
  reply.header("Cache-Control", "no-store");
  const authorization = request.headers.authorization;
  const token = /^Bearer +(\S+)$/i.exec(authorization ?? "")?.[1];

  if (!token) return unauthorized(reply);

  try {
    const userId = await verifyAccessToken(token);
    if (!z.uuid().safeParse(userId).success) return unauthorized(reply);

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true }
    });

    if (user === null) return unauthorized(reply);
    if (user.status !== UserStatus.active) {
      return reply.code(403).send({
        error: { code: "ACCOUNT_DISABLED", message: "This account cannot access notifications" }
      });
    }

    // Each request gets its own identity from the verified token and account.
    request.setDecorator("user", { id: user.id });
  } catch (error) {
    if (error instanceof errors.JOSEError) return unauthorized(reply);

    request.log.error({ err: error }, "Failed to authenticate notification request");
    return reply.code(500).send({
      error: { code: "INTERNAL_ERROR", message: "Unable to authenticate notification request" }
    });
  }
}

function unauthorized(reply: FastifyReply) {
  return reply.header("WWW-Authenticate", "Bearer").code(401).send({
    error: { code: "UNAUTHORIZED", message: "A valid access token is required" }
  });
}
