import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../../lib/db.ts";
import { verifyAccessToken } from "../../lib/auth/tokens.ts";
import { UserStatus, Locale, Prisma ,FriendshipStatus} from "../../generated/prisma/index.js";
import { fileTypeFromBuffer } from "file-type";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { errors } from "jose";

const userParamsSchema = z.object({
  id: z.uuid(),
});

const updateProfileBodySchema = z.strictObject({
  fullName: z.string().trim().min(1).max(70).optional(),
  phone: z
    .string()
    .trim()
    .regex(
      /^(0|\+212)[567][0-9]{8}$/,
      "Enter a Moroccan phone number, like 0612345678 or +212612345678, without spaces or dashes.",
    )
    .nullable()
    .optional(),
  locale: z.enum([Locale.fr, Locale.ar, Locale.en]).optional(),
});

//request.params	Dynamic URL path parameters, such as :id
//request.query	Query parameters, such as ?page=2
//request.body	Data sent in the HTTP request body
export async function userRoutes(app: FastifyInstance) {
  //**  GET /users/:id   *
  // khas boxe yjawbni ela isOnline
  app.get("/:id", async (request, reply) => {
    const result = userParamsSchema.safeParse(request.params);

    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "INVALID_USER_ID",
          message: "The user ID must be a valid UUID.",
        },
      });
    }

    const user = await db.user.findUnique({
      where: {
        id: result.data.id,
      },
      select: {
        id: true,
        fullName: true,
        role: true,
        createdAt: true,
        avatarPath: true,
      },
    });

    if (!user) {
      return reply.code(404).send({
        error: {
          code: "NOT_FOUND",
          message: "The user was not found.",
        },
      });
    }

    //check if the visitor is authenticated
    let visitorId: string | null = null;
    const authorization = request.headers.authorization;

    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);

      if (match && match[1]) {
        try {
          visitorId = await verifyAccessToken(match[1]);
        } catch (error) {
          if (error instanceof errors.JOSEError) {
            visitorId = null;
          } else {
            throw error;
          }
        }
      }
    }
    //decide the relationship
    let friendship:"none"|"pending"|"friends" ="none";
    if(visitorId !== null && visitorId !== user.id){
        const relationship=await db.friendship.findFirst({
            where:{
                OR:[
                    {
                        requesterId:visitorId,
                        addresseeId:user.id,
                    },
                    {
                        requesterId:user.id,
                        addresseeId:visitorId,
                    },
                ],
            },
            select:{
                status:true,
            },
        });
        if(relationship){
            if(relationship.status === FriendshipStatus.accepted){
                friendship = "friends";
            }else{
                friendship="pending";
            }
        }
    }
    const isOnline = app.isUserOnline(user.id);
    return reply.code(200).send({
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      memberSince: user.createdAt.toISOString(),
      avatarUrl: user.avatarPath,
      friendship:friendship,
      isOnline:isOnline,
    });
  });

  //**  PATCH /users/me/avatar */

  app.patch("/me", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;
    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      } else {
        token = undefined;
      }
    } else {
      token = undefined;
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
    let userId: string;
    try {
      userId = await verifyAccessToken(token);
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

    const user = await db.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        status: true,
      },
    });
    if (!user) {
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
    if (user.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot update this profile.",
        },
      });
    }
    const result = updateProfileBodySchema.safeParse(request.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => {
        let field: string | null = null;
        let code = "INVALID_BODY";

        if (typeof issue.path[0] === "string") {
          field = issue.path[0];
          code = "INVALID_FIELD";
        }
        return {
          field: field,
          code: code,
          message: issue.message,
        };
      });
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Check your profile changes.",
          details: details,
        },
      });
    }
    if (
      result.data.fullName === undefined &&
      result.data.phone === undefined &&
      result.data.locale === undefined
    ) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_FAILED",
          message: "Provide at least one field to update asa7bi!",
        },
      });
    }

    try {
      const updatedUser = await db.user.update({
        where: {
          id: user.id,
          status: UserStatus.active,
        },
        data: result.data,
        select: {
          id: true,
          fullName: true,
          phone: true,
          locale: true,
        },
      });

      return reply.code(200).send({
        user: updatedUser,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2025") {
          return reply.code(403).send({
            error: {
              code: "PROFILE_UPDATE_NOT_ALLOWED",
              message: "The account no longer exists or is disabled.",
            },
          });
        }
      }

      throw error;
    }
  });

  //** PATHCH  /users/me/avatar */
  app.post("/me/avatar", async (request, reply) => {
    const authorization = request.headers.authorization;
    let token: string | undefined;
    if (authorization) {
      const match = /^Bearer +(\S+)$/i.exec(authorization);
      if (match) {
        token = match[1];
      } else {
        token = undefined;
      }
    } else {
      token = undefined;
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
    let userId: string;
    try {
      userId = await verifyAccessToken(token);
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

    const user = await db.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        status: true,
        avatarPath: true,
      },
    });
    if (!user) {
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
    if (user.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot upload an avatar.",
        },
      });
    }
    if (!request.isMultipart()) {
      return reply.code(415).send({
        error: {
          code: "BAD_TYPE",
          message: "Send the avatar using multipart/form-data.",
        },
      });
    }
    const uploadedFile = await request.file();

    if (!uploadedFile) {
      return reply.code(400).send({
        error: {
          code: "FILE_REQUIRED",
          message: "An avatar file is required.",
        },
      });
    }

    //similar to an array, but specifically designed to store binary data (bytes) in Node.js.
    let imageBuffer: Buffer;
    try {
      imageBuffer = await uploadedFile.toBuffer();
    } catch (error) {
      if (error instanceof app.multipartErrors.RequestFileTooLargeError) {
        return reply.code(413).send({
          error: {
            code: "FILE_TOO_LARGE",
            message: "The avatar must not exceed 5MB.",
          },
        });
      }
      throw error;
    }
    if (uploadedFile.fieldname !== "file") {
      return reply.code(400).send({
        error: {
          code: "INVALID_FIELD",
          message: 'Send the avatar in a field named "file".',
        },
      });
    }

    const detectedType = await fileTypeFromBuffer(imageBuffer);
    if (!detectedType) {
      return reply.code(415).send({
        error: {
          code: "BAD_TYPE",
          message: "The file format could not be recognized.",
        },
      });
    }
    if (
      detectedType.mime !== "image/jpeg" &&
      detectedType.mime !== "image/png" &&
      detectedType.mime !== "image/webp"
    ) {
      return reply.code(415).send({
        error: {
          code: "BAD_TYPE",
          message: "The avatar must be a JPEG, PNG, or WebP image.",
        },
      });
    }

    const filename = `${randomUUID()}.${detectedType.ext}`;
    const uploadsDirectory = new URL("../../../uploads/", import.meta.url);
    await mkdir(uploadsDirectory, { recursive: true });

    const fileLocation = new URL(filename, uploadsDirectory);
    const avatarUrl = `/uploads/${filename}`;
    await writeFile(fileLocation, imageBuffer, { flag: "wx" });

    let previousAvatarPath: string | null | undefined;
    try {
      previousAvatarPath = await db.$transaction(async (tx) => {
        // Serialize replacements so concurrent uploads clean up the latest avatar.
        const [currentUser] = await tx.$queryRaw<{ avatarPath: string | null }[]>`
          SELECT avatar_path AS "avatarPath" FROM users
          WHERE id = ${user.id}::uuid FOR UPDATE
        `;
        await tx.user.update({
          where: {
            id: user.id,
            status: UserStatus.active,
          },
          data: {
            avatarPath: avatarUrl,
          },
        });
        return currentUser?.avatarPath;
      });
    } catch (error) {
      try {
        await unlink(fileLocation);
      } catch (cleanupError) {
        request.log.error(
          { err: cleanupError },
          "Failed to remove an unused avatar file",
        );
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2025") {
          return reply.code(403).send({
            error: {
              code: "PROFILE_UPDATE_NOT_ALLOWED",
              message: "The account no longer exists or is disabled.",
            },
          });
        }
      }
      throw error;
    }

    if (previousAvatarPath && previousAvatarPath.startsWith("/uploads/")) {
      const previousFilename = previousAvatarPath.slice("/uploads/".length);
      const previousFileLocation = new URL(previousFilename, uploadsDirectory);

      if (
        previousFileLocation.href.startsWith(uploadsDirectory.href) &&
        previousFileLocation.href !== fileLocation.href
      ) {
        try {
          await unlink(previousFileLocation);
        } catch (cleanupError) {
          request.log.warn(
            { err: cleanupError },
            "Failed to remove the previous avatar file",
          );
        }
      }
    }

    return reply.code(200).send({
      avatarUrl: avatarUrl,
    });
  });
}
