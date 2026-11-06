import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { verifyAccessToken } from "../../lib/auth/tokens.ts";
import { errors } from "jose";
import { db } from "../../lib/db.ts";
import {
  UserStatus,
  FriendshipStatus,
  Prisma,
  Role
} from "../../generated/prisma/index.js";
import type { NotificationConnections } from "../notifications/connections.ts";

const sendFriendRequestBodySchema = z.strictObject({ userId: z.uuid() });
const friendRequestParamsSchema = z.strictObject({
  id: z.uuid(),
});
const removeFriendParamsSchema = z.strictObject({
  userId: z.uuid(),
});

export async function friendRoutes(
  app: FastifyInstance,
  options: { notifications: NotificationConnections },
) {
  // Send a friend request to another user, or accept their existing incoming request.
  app.post("/requests", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;

    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      }
    }
    if (!token) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "A Bearer access token is required.",
          },
        });
    }
    let senderId: string;
    try {
      senderId = await verifyAccessToken(token);
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return reply
          .header("WWW-Authenticate", "Bearer")
          .code(401)
          .send({
            error: {
              code: "UNAUTHORIZED",
              message: "The access token is invalid or expired.",
            },
          });
      }
      throw error;
    }

    const sender = await db.user.findUnique({
      where: {
        id: senderId,
      },
      select: {
        id: true,
        status: true,
        role:true
      },
    });

    if (!sender) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "The user account no longer exists.",
          },
        });
    }
    if (sender.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot send friend requests.",
        },
      });
    }

    const result = sendFriendRequestBodySchema.safeParse(request.body);

    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Provide a valid userId UUID with no extra fields.",
        },
      });
    }

    const recipientId = result.data.userId;
    const recipient = await db.user.findUnique({
      where: {
        id: recipientId,
      },
      select: {
        id: true,
        role:true
      },
    });
    if (!recipient) {
      return reply.code(404).send({
        error: {
          code: "USER_NOT_FOUND",
          message: "The recipient was not found.",
        },
      });
    }
    if (recipient.id === sender.id) {
      return reply.code(400).send({
        error: {
          code: "CANNOT_FRIEND_SELF",
          message: "You cannot send yourself a friend request.",
        },
      });
    }
    const rolesAllowed=(sender.role === Role.customer && recipient.role === Role.provider) ||
                        (sender.role ===Role.provider &&recipient.role === Role.customer);
    if(!rolesAllowed){
      return reply.code(403).send({
        error:{
          code: "FRIENDSHIP_ROLE_NOT_ALLOWED",
          message:"Friendships are only allowed between a customer and a provider."
        },
      });
    }
    const existingRelationship = await db.friendship.findFirst({
      where: {
        OR: [
          {
            requesterId: sender.id,
            addresseeId: recipient.id,
          },
          {
            requesterId: recipient.id,
            addresseeId: sender.id,
          },
        ],
      },
      select: {
        id: true,
        requesterId: true,
        status: true,
      },
    });

    try {
      if (existingRelationship) {
        if (existingRelationship.status === FriendshipStatus.accepted) {
          return reply.code(409).send({
            error: {
              code: "ALREADY_FRIENDS",
              message: "You are already friends with this user.",
            },
          });
        }
        if (existingRelationship.requesterId === sender.id) {
          return reply.code(409).send({
            error: {
              code: "REQUEST_ALREADY_SENT",
              message: "You already sent this user a friend request.",
            },
          });
        }
        if (
          existingRelationship.status === FriendshipStatus.pending &&
          existingRelationship.requesterId === recipient.id
        ) {
          const accepted = await db.$transaction(async (tx) => {
            const friendship = await tx.friendship.update({
              where: {
                id: existingRelationship.id,
                status: FriendshipStatus.pending,
                requesterId: recipient.id,
                addresseeId: sender.id,
              },
              data: {
                status: FriendshipStatus.accepted,
                acceptedAt: new Date(),
              },
              select: {
                id: true,
                status: true,
              },
            });
            const notification = await tx.notification.create({
              data: {
                userId: recipient.id,
                type: "friend_accepted",
                payload: {
                  friendshipId: friendship.id,
                  actorId: sender.id,
                },
              },
            });
            return {
              friendship: friendship,
              notification: notification,
            };
          });
          try {
            await options.notifications.publish(accepted.notification);
          } catch (error) {
            request.log.error(
              { err: error },
              "Failed to deliver the saved friend-accepted notification",
            );
          }
          return reply.code(200).send(accepted.friendship);
        }
      }
      const created = await db.$transaction(async (tx) => {
        const friendship = await tx.friendship.create({
          data: {
            requesterId: sender.id,
            addresseeId: recipient.id,
            status: FriendshipStatus.pending,
          },
          select: {
            id: true,
            status: true,
          },
        });

        const notification = await tx.notification.create({
          data: {
            userId: recipient.id,
            type: "friend_request",
            payload: {
              friendshipId: friendship.id,
              actorId: sender.id,
            },
          },
        });

        return {
          friendship: friendship,
          notification: notification,
        };
      });
      try {
        await options.notifications.publish(created.notification);
      } catch (error) {
        request.log.error(
          { err: error },
          "Failed to deliver the saved friend-request notification",
        );
      }
      return reply.code(201).send(created.friendship);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002" || error.code === "P2025") {
          return reply.code(409).send({
            error: {
              code: "RELATIONSHIP_CHANGED",
              message:
                "The relationship changed while processing. Please try again.",
            },
          });
        }
      }

      throw error;
    }
  });
  app.get("/requests", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;

    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      }
    }
    if (!token) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "A Bearer access token is required.",
          },
        });
    }
    let senderId: string;
    try {
      senderId = await verifyAccessToken(token);
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return reply
          .header("WWW-Authenticate", "Bearer")
          .code(401)
          .send({
            error: {
              code: "UNAUTHORIZED",
              message: "The access token is invalid or expired.",
            },
          });
      }
      throw error;
    }

    const sender = await db.user.findUnique({
      where: {
        id: senderId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!sender) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "The user account no longer exists.",
          },
        });
    }
    if (sender.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot view friend requests.",
        },
      });
    }
    const pendingRequests = await db.friendship.findMany({
      where: {
        addresseeId: sender.id,
        status: FriendshipStatus.pending,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        createdAt: true,
        requester: {
          select: {
            id: true,
            fullName: true,
            avatarPath: true,
          },
        },
      },
    });
    const incoming = pendingRequests.map((friendRequest) => {
      return {
        id: friendRequest.id,
        createdAt: friendRequest.createdAt.toISOString(),
        from: {
          id: friendRequest.requester.id,
          fullName: friendRequest.requester.fullName,
          avatarUrl: friendRequest.requester.avatarPath,
        },
      };
    });
    const sentRequests = await db.friendship.findMany({
      where: {
        requesterId: sender.id,
        status: FriendshipStatus.pending,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        createdAt: true,
        addressee: {
          select: {
            id: true,
            fullName: true,
            avatarPath: true,
          },
        },
      },
    });

    const outgoing = sentRequests.map((friendRequest) => {
      return {
        id: friendRequest.id,
        createdAt: friendRequest.createdAt.toISOString(),
        to: {
          id: friendRequest.addressee.id,
          fullName: friendRequest.addressee.fullName,
          avatarUrl: friendRequest.addressee.avatarPath,
        },
      };
    });
    return reply.code(200).send({
      incoming: incoming,
      outgoing: outgoing,
    });
  });
  app.post("/requests/:id/accept", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;

    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      }
    }
    if (!token) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "A Bearer access token is required.",
          },
        });
    }
    let senderId: string;
    try {
      senderId = await verifyAccessToken(token);
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return reply
          .header("WWW-Authenticate", "Bearer")
          .code(401)
          .send({
            error: {
              code: "UNAUTHORIZED",
              message: "The access token is invalid or expired.",
            },
          });
      }
      throw error;
    }

    const sender = await db.user.findUnique({
      where: {
        id: senderId,
      },
      select: {
        id: true,
        status: true,
        role:true
      },
    });

    if (!sender) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "The user account no longer exists.",
          },
        });
    }
    if (sender.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot accept friend requests.",
        },
      });
    }
    const result = friendRequestParamsSchema.safeParse(request.params);
    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Provide a valid friendship request ID.",
        },
      });
    }
    const friendshipId = result.data.id;

    const friendRequest = await db.friendship.findUnique({
      where: {
        id: friendshipId,
      },
      select: {
        id: true,
        requesterId: true,
        addresseeId: true,
        status: true,
        requester:{
          select:{
            role:true
          }
        }
      },
    });
    if (
      !friendRequest ||
      friendRequest.addresseeId !== sender.id ||
      friendRequest.status !== FriendshipStatus.pending
    ) {
      return reply.code(404).send({
        error: {
          code: "REQUEST_NOT_FOUND",
          message: "No pending friend request was found for you.",
        },
      });
    }
    const rolesAllowed=(sender.role === Role.customer && friendRequest.requester.role===Role.provider)||
                        (sender.role===Role.provider && friendRequest.requester.role === Role.customer);
    if(!rolesAllowed){
      return reply.code(403).send({
        error:{
            code:"FRIENDSHIP_ROLE_NOT_ALLOWED",
            message:"Friendships are only allowed between a customer and a provider.",
        }
      });
    }
    try {
      const accepted = await db.$transaction(async (tx) => {
        const friendship = await tx.friendship.update({
          where: {
            id: friendRequest.id,
            addresseeId: sender.id,
            status: FriendshipStatus.pending,
          },
          data: {
            status: FriendshipStatus.accepted,
            acceptedAt: new Date(),
          },
          select: {
            id: true,
            status: true,
          },
        });
        const notification = await tx.notification.create({
          data: {
            userId: friendRequest.requesterId,
            type: "friend_accepted",
            payload: {
              friendshipId: friendship.id,
              actorId: sender.id,
            },
          },
        });
        return {
          friendship: friendship,
          notification: notification,
        };
      });
      try {
        await options.notifications.publish(accepted.notification);
      } catch (error) {
        request.log.error(
          { err: error },
          "Failed to deliver the saved friend-accepted notification",
        );
      }
      return reply.code(200).send(accepted.friendship);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2025") {
          return reply.code(404).send({
            error: {
              code: "REQUEST_NOT_FOUND",
              message: "No pending friend request was found for you.",
            },
          });
        }
      }

      throw error;
    }
  });
  app.delete("/requests/:id", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;

    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      }
    }
    if (!token) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "A Bearer access token is required.",
          },
        });
    }
    let senderId: string;
    try {
      senderId = await verifyAccessToken(token);
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return reply
          .header("WWW-Authenticate", "Bearer")
          .code(401)
          .send({
            error: {
              code: "UNAUTHORIZED",
              message: "The access token is invalid or expired.",
            },
          });
      }
      throw error;
    }

    const sender = await db.user.findUnique({
      where: {
        id: senderId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!sender) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "The user account no longer exists.",
          },
        });
    }
    if (sender.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot decline or cancel friend requests.",
        },
      });
    }
    const result = friendRequestParamsSchema.safeParse(request.params);
    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Provide a valid friendship request ID.",
        },
      });
    }
    const friendshipId = result.data.id;
    const resultDelete = await db.$transaction(async tx => {
      const friendRequest = await tx.friendship.findUnique({ where: { id: friendshipId } });
      const deleted = await tx.friendship.deleteMany({
        where: {
          id: friendshipId,
          status: FriendshipStatus.pending,
          OR: [{ requesterId: sender.id }, { addresseeId: sender.id }],
        },
      });
      if (deleted.count === 0 || !friendRequest) return null;

      // Only the requester cancelling removes the original notification.
      // A decline is deliberately silent: no new notification or live event.
      if (friendRequest.requesterId !== sender.id) return [];
      const where = {
        userId: friendRequest.addresseeId,
        type: "friend_request",
        payload: { path: ["friendshipId"], equals: friendshipId },
      };
      const notifications = await tx.notification.findMany({
        where, select: { id: true, userId: true },
      });
      await tx.notification.deleteMany({ where });
      return notifications;
    });
    if (resultDelete === null) {
      return reply.code(404).send({
        error: {
          code: "REQUEST_NOT_FOUND",
          message: "No pending friend request was found for you.",
        },
      });
    }
    for (const notification of resultDelete) {
      try {
        await options.notifications.publishEvent(notification.userId, {
          type: "notification.deleted", notificationId: notification.id,
        });
      } catch (error) {
        request.log.error({ err: error }, "Failed to deliver notification deletion");
      }
    }
    return reply.code(204).send();
  });
  app.get("/", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;

    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      }
    }
    if (!token) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "A Bearer access token is required.",
          },
        });
    }
    let senderId: string;
    try {
      senderId = await verifyAccessToken(token);
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return reply
          .header("WWW-Authenticate", "Bearer")
          .code(401)
          .send({
            error: {
              code: "UNAUTHORIZED",
              message: "The access token is invalid or expired.",
            },
          });
      }
      throw error;
    }

    const sender = await db.user.findUnique({
      where: {
        id: senderId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!sender) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "The user account no longer exists.",
          },
        });
    }
    if (sender.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot view friends.",
        },
      });
    }
    const friendships = await db.friendship.findMany({
      where: {
        status: FriendshipStatus.accepted,
        OR: [{ requesterId: sender.id }, { addresseeId: sender.id }],
      },
      orderBy: {
        acceptedAt: "desc",
      },
      select: {
        requesterId: true,
        acceptedAt: true,
        requester: {
          select: {
            id: true,
            fullName: true,
            avatarPath: true,
          },
        },
        addressee: {
          select: {
            id: true,
            fullName: true,
            avatarPath: true,
          },
        },
      },
    });
    const friends = friendships.map((friendship) => {
      let friend;
      if (friendship.requesterId === sender.id) {
        friend = friendship.addressee;
      } else {
        friend = friendship.requester;
      }
      return {
        id: friend.id,
        fullName: friend.fullName,
        avatarUrl: friend.avatarPath,
        isOnline: app.isUserOnline(friend.id),
        since: friendship.acceptedAt,
      };
    });
    return reply.code(200).send({
      data: friends,
    });
  });
  app.delete("/:userId", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;

    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      }
    }
    if (!token) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "A Bearer access token is required.",
          },
        });
    }
    let senderId: string;
    try {
      senderId = await verifyAccessToken(token);
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return reply
          .header("WWW-Authenticate", "Bearer")
          .code(401)
          .send({
            error: {
              code: "UNAUTHORIZED",
              message: "The access token is invalid or expired.",
            },
          });
      }
      throw error;
    }

    const sender = await db.user.findUnique({
      where: {
        id: senderId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!sender) {
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({
          error: {
            code: "UNAUTHORIZED",
            message: "The user account no longer exists.",
          },
        });
    }
    if (sender.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot remove friends.",
        },
      });
    }
    const result = removeFriendParamsSchema.safeParse(request.params);
    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Provide a valid friend user ID.",
        },
      });
    }
    const friendUserId = result.data.userId;
    const notification = await db.$transaction(async tx => {
      const deleted = await tx.friendship.deleteMany({
        where:{
            status:FriendshipStatus.accepted,
            OR:[
                {
                    requesterId:sender.id,
                    addresseeId:friendUserId,
                },
                {
                    requesterId:friendUserId,
                    addresseeId:sender.id,
                },
            ],
        },
      });
      if (deleted.count === 0) return null;
      return tx.notification.create({
        data: {
          userId: friendUserId,
          type: "friend_removed",
          payload: { actorId: sender.id, userId: sender.id },
        },
      });
    });
    if(notification === null){
        return reply.code(404).send({
            error:{
                code:"NOT_FRIENDS",
                message:"You are not friends with this user.",
            },
        });
    }
    try {
      await options.notifications.publish(notification);
    } catch (error) {
      request.log.error({ err: error }, "Failed to deliver friend-removed notification");
    }
    return reply.code(204).send();
  });
}
