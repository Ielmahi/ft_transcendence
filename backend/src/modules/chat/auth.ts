import type { FastifyReply, FastifyRequest } from "fastify";
import { errors } from "jose";
import { z } from "zod";
import { UserStatus } from "../../generated/prisma/index.js";
import { db } from "../../lib/db.ts";
import { verifyAccessTokenDetails } from "../../lib/auth/tokens.ts";

export interface ChatUser {
  id: string;
  expiresAt: number;
}

// Only negotiate the public protocol name, never echo the access token.
export function selectChatProtocol(protocols: Set<string>) {
  if (protocols.has("chat")) return "chat";
  return false;
}

export async function identifyChatUser(request: FastifyRequest, reply: FastifyReply) {
  const authorization = request.headers.authorization;
  let token: string | undefined;

  if (authorization !== undefined) {
    token = /^Bearer +(\S+)$/i.exec(authorization)?.[1];
  } else if (request.ws) {
    // Browsers cannot set Authorization on new WebSocket(). They can send
    // protocols: ["chat", "auth." + accessToken]. Keep tokens out of URLs.
    const header = request.headers["sec-websocket-protocol"];
    const protocols = header?.split(",").map(value => value.trim()) ?? [];
    if (protocols.length === 2 && protocols.includes("chat")) {
      const credential = protocols.find(value => value.startsWith("auth."));
      token = credential?.slice("auth.".length);
    }
  }

  // Existing protected chat handlers reject requests without a user.
  // This also keeps the public chat /ping route available.
  if (!token && authorization === undefined) return;

  try {
    if (!token) {
      return unauthorized(reply);
    }

    const { userId, expiresAt } = await verifyAccessTokenDetails(token);
    if (!z.uuid().safeParse(userId).success) {
      return unauthorized(reply);
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true }
    });

    if (user === null) return unauthorized(reply);

    if (user.status !== UserStatus.active) {
      return reply.code(403).send({
        error: { code: "ACCOUNT_DISABLED", message: "This account cannot access chat" }
      });
    }

    request.setDecorator<ChatUser>("user", { id: user.id, expiresAt });
  } catch (error) {
    if (error instanceof errors.JOSEError) return unauthorized(reply);

    request.log.error({ err: error }, "Failed to authenticate chat request");
    return reply.code(500).send({
      error: { code: "INTERNAL_ERROR", message: "Unable to authenticate chat request" }
    });
  }
}

function unauthorized(reply: FastifyReply) {
  return reply.header("WWW-Authenticate", "Bearer").code(401).send({
    error: { code: "UNAUTHORIZED", message: "A valid access token is required" }
  });
}
