import type { FastifyInstance } from "fastify";
//Unlike import type, this imports code that will actually run.
import { z } from "zod";
import { Role, Prisma, UserStatus } from "../../generated/prisma/index.js";
import { readFileSync } from "node:fs"; //Node’s built-in filesystem module
import { db } from "../../lib/db.ts";
import { hashPassword, verifyPassword } from "../../lib/auth/password.ts";
import {
  createAccessToken,
  createRefreshToken,
  hashRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "../../lib/auth/tokens.ts";
import { decodeJwt, errors } from "jose";
import {
  createGoogleLoginAttempt,
  buildGoogleAuthorizationUrl,
  authenticateGoogleCallback,
  readGoogleRequestRole,
} from "../../lib/auth/google.ts";
import { createLoginSession } from "../../lib/auth/session.ts";
import { findUserByGoogleSub, createGoogleUser } from "./google-service.ts";

const blocklistText = readFileSync(
  new URL("./common-passwords.txt", import.meta.url),
  "utf8",
);
const blockedPasswords = new Set(
  blocklistText.split(/\r?\n/).filter((line) => line.length > 0),
);

//registerBodySchema is a Zod object-schema instance. Its TypeScript type is a form of ZodObject
//z.strictObject(...) is a function that returns a validator object
const registerBodySchema = z.strictObject({
  fullName: z.string().trim().min(1),
  email: z.email(),
  password: z
    .string()
    .min(10, "Password must contain at least 10 characters.")
    .max(128, "Password must contain at most 128 characters."),
  role: z.enum([Role.customer, Role.provider]),
});

const loginBodySchema = z.strictObject({
  email: z.email(),
  password: z.string().min(1).max(128),
});
const googleLoginQuerySchema=z.strictObject({
  role:z.enum([
    Role.customer,
    Role.provider,
  ]).default(Role.customer),
});
const googleCallbackQuerySchema = z.object({
  state: z.string().min(1),
  code: z.string().min(1).optional(),
  error: z.string().min(1).optional(),
});

function getGoogleLoginUrl(errorCode?: string): string {
  let frontendUrl: string;

  if (process.env.PUBLIC_URL) {
    frontendUrl = process.env.PUBLIC_URL;
  } else {
    frontendUrl = "https://localhost";
  }

  const loginUrl = new URL("/login", frontendUrl);

  if (errorCode) {
    loginUrl.searchParams.set("error", errorCode);
  }

  return loginUrl.toString();
}

export async function authRoutes(app: FastifyInstance) {
  app.get("/ping", async () => {
    return { message: "Auth routes are working!" };
  });

  //**GET ?GOOGLE */
  app.get("/google", async (request, reply) => {
    const result =googleLoginQuerySchema.safeParse(request.query);
    if(!result.success){
      return reply.code(400).send({
        error:{
          code:"VALIDATION_FAILED",
          message:"Role must be customer or provider.",
        },
      });
    }
    const requestRole=result.data.role;
    const attempt = createGoogleLoginAttempt();
    const authorizationUrl = buildGoogleAuthorizationUrl(
      attempt.state,
      attempt.nonce,
    );

    reply.setCookie("googleState", attempt.state, {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      sameSite: "lax",
      signed: true,
      path: "/api/v1/auth/google",
      maxAge: 600,
    });
    reply.setCookie("googleNonce", attempt.nonce, {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      sameSite: "lax",
      signed: true,
      path: "/api/v1/auth/google",
      maxAge: 600,
    });
    reply.setCookie("googleRole",JSON.stringify({state:attempt.state,role:requestRole,}),
  {
    httpOnly:true,
    secure:process.env.NODE_ENV !== "development",
    sameSite:"lax",
    signed:true,
    path:"/api/v1/auth/google",
    maxAge:600,
  });
    reply.header("Cache-Control", "no-store");
    return reply.redirect(authorizationUrl);
  });
  //** GET  GOOGLE/CALLBACK */
  app.get("/google/callback", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    reply.header("Referrer-Policy", "no-referrer");

    reply.clearCookie("googleState", {
      path: "/api/v1/auth/google",
    });
    reply.clearCookie("googleNonce", {
      path: "/api/v1/auth/google"
    });

    reply.clearCookie("googleRole",
      {path:"/api/v1/auth/google"}
    );
    const result = googleCallbackQuerySchema.safeParse(request.query);

    if (!result.success) {
      return reply.redirect(getGoogleLoginUrl("GOOGLE_LOGIN_FAILED"));
    }

    if (result.data.error || !result.data.code) {
      return reply.redirect(getGoogleLoginUrl("GOOGLE_LOGIN_FAILED"));
    }

    let identity;

    try {
      identity = await authenticateGoogleCallback(
        request,
        result.data.code,
        result.data.state,
      );
    } catch {
      return reply.redirect(getGoogleLoginUrl("GOOGLE_LOGIN_FAILED"));
    }

    if (!identity) {
      return reply.redirect(getGoogleLoginUrl("INVALID_GOOGLE_STATE"));
    }
    const requestRole=readGoogleRequestRole(request,result.data.state);
    if(!requestRole){
      return reply.redirect(getGoogleLoginUrl("INVALID_GOOGLE_STATE"));
    }

    let user = await findUserByGoogleSub(identity.sub);

    if (!user) {
      let fullName = identity.email;

      if (identity.name) {
        fullName = identity.name;
      }

      try {
        user = await createGoogleUser(identity.sub, identity.email, fullName,requestRole);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          user = await findUserByGoogleSub(identity.sub);
        } else {
          throw error;
        }
      }
    }

    if (!user) {
      return reply.redirect(getGoogleLoginUrl("GOOGLE_ACCOUNT_CONFLICT"));
    }

    if (user.status !== UserStatus.active) {
      return reply.redirect(getGoogleLoginUrl("ACCOUNT_DISABLED"));
    }

    const session = await createLoginSession(user.id);

    reply.setCookie("refreshToken", session.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      sameSite: "lax",
      path: "/api/v1/auth",
      expires: session.expiresAt,
    });

    return reply.redirect(getGoogleLoginUrl());
  });

  // ** /REGISTER. **

  app.post("/register", async (request, reply) => {
    const result = registerBodySchema.safeParse(request.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => {
        let field;

        if (issue.path[0] !== undefined && issue.path[0] !== null) {
          field = issue.path[0];
        } else {
          field = null;
        }

        let code;

        if (field === null) {
          code = "INVALID_BODY";
        } else {
          code = "INVALID_FIELD";
        }

        if (field === "password") {
          if (issue.code === "too_small") {
            code = "PASSWORD_TOO_SHORT";
          } else if (issue.code === "too_big") {
            code = "PASSWORD_TOO_LONG";
          }
        } else if (field === "email" && issue.code === "invalid_format") {
          code = "EMAIL_INVALID";
        }
        return {
          field: field,
          code: code,
          message: issue.message,
        };
      });

      return reply.code(400).send({
        error: {
          code: "INVALID_REGISTRATION",
          message: "Registration details are invalid.",
          details: details,
        },
      });
    }

    if (blockedPasswords.has(result.data.password)) {
      return reply.code(400).send({
        error: {
          code: "INVALID_REGISTRATION",
          message: "Registration details are invalid.",
          details: [
            {
              field: "password",
              code: "PASSWORD_TOO_COMMON",
              message: "This password is too common. Choose another password.",
            },
          ],
        },
      });
    }

    const existingUser = await db.user.findUnique({
      where: {
        email: result.data.email,
      },
      select: {
        id: true,
      },
    });
    if (existingUser) {
      return reply.code(409).send({
        error: {
          code: "INVALID_REGISTRATION",
          message: "Registration details are invalid.",
          details: [
            {
              field: "email",
              code: "EMAIL_ALREADY_IN_USE",
              message: "An account with this email already exists.",
            },
          ],
        },
      });
    }
    const passwordHash = await hashPassword(result.data.password);
    try {
      const user = await db.user.create({
        data: {
          fullName: result.data.fullName,
          email: result.data.email,
          role: result.data.role,
          passwordHash: passwordHash,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
        },
      });
      return reply.code(201).send({
        user: user, //javascript object containing the fiels i. selected in db.user.create()
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        Array.isArray(error.meta?.target) &&
        error.meta.target.includes("email")
      ) {
        return reply.code(409).send({
          error: {
            code: "INVALID_REGISTRATION",
            message: "Registration details are invalid.",
            details: [
              {
                field: "email",
                code: "EMAIL_ALREADY_IN_USE",
                message: "An account with this email already exists.",
              },
            ],
          },
        });
      }
      throw error;
    }
  });

  //.  LOGIN

  app.post("/login", async (request, reply) => {
    const result = loginBodySchema.safeParse(request.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => {
        const field = issue.path[0] ?? null;

        return {
          field: field,
          code: field === null ? "INVALID_BODY" : "INVALID_FIELD",
          message: issue.message,
        };
      });
      return reply.code(400).send({
        error: {
          code: "INVALID_LOGIN_INPUT",
          message: "Check your email and password fields.",
          details: details,
        },
      });
    }
    const user = await db.user.findUnique({
      where: {
        email: result.data.email,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        passwordHash: true,
        status: true,
      },
    });
    if (!user || user.passwordHash === null) {
      return reply.code(401).send({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Email or password is incorrect.",
        },
      });
    }
    const passwordMatches = await verifyPassword(
      user.passwordHash,
      result.data.password,
    );
    if (!passwordMatches) {
      return reply.code(401).send({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Email or password is incorrect.",
        },
      });
    }
    if (user.status !== UserStatus.active) {
      return reply.code(403).send({
        error: {
          code: "ACCOUNT_DISABLED",
          message: "This account cannot log in.",
        },
      });
    }
    const accessToken = await createAccessToken(user.id);
    const refreshToken = await createRefreshToken(user.id);
    const tokenHash = hashRefreshToken(refreshToken);
    const refreshPayload = decodeJwt(refreshToken);

    if (typeof refreshPayload.exp !== "number") {
      throw new Error("Generated refresh token is missing its expiration.");
    }
    const expiresAt = new Date(refreshPayload.exp * 1000);

    await db.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: tokenHash,
        expiresAt: expiresAt,
      },
    });

    reply.setCookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      sameSite: "lax",
      path: "/api/v1/auth",
      expires: expiresAt,
    });
    return reply.code(200).send({
      accessToken: accessToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  });

  // ** /ME. **
  app.get("/me", async (request, reply) => {
    const authorization = request.headers.authorization;
    const match = /^Bearer +(\S+)$/i.exec(authorization ?? "");
    const token = match?.[1];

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
        fullName: true,
        email: true,
        role: true,
        status: true,
        phone: true,
        locale: true,
        avatarPath: true,
        providerProfile: {
          select: {
            id: true,
            cityId: true,
            hourlyRate: true,
            bio: true,
            isAvailable: true,
            ratingAvg: true,
            reviewCount: true,
          },
        },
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
          message: "This account cannot access this ressource.",
        },
      });
    }
    let providerProfile = null;

    if (user.providerProfile) {
      const profile = user.providerProfile;

      providerProfile = {
        id: profile.id,
        cityId: profile.cityId,
        hourlyRate: Number(profile.hourlyRate),
        bio: profile.bio,
        isAvailable: profile.isAvailable,
        ratingAvg: Number(profile.ratingAvg),
        reviewCount: profile.reviewCount,
      };
    }
    return reply.code(200).send({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        phone: user.phone,
        locale: user.locale,
        avatarUrl: user.avatarPath,
      },
      providerProfile: providerProfile,
    });
  });

  // **   /refresh      **

  app.post("/refresh", async (request, reply) => {
    const token = request.cookies.refreshToken;

    if (!token) {
      return reply.code(401).send({
        error: {
          code: "UNAUTHORIZED",
          message: "A refresh token is required.",
        },
      });
    }
    let userId: string;
    try {
      userId = await verifyRefreshToken(token);
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return reply.code(401).send({
          error: {
            code: "UNAUTHORIZED",
            message: "The refresh token is invalid or expired.",
          },
        });
      }
      throw error;
    }
    const tokenHash = hashRefreshToken(token);
    const storedToken = await db.refreshToken.findUnique({
      where: {
        tokenHash: tokenHash,
      },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
    if (
      !storedToken ||
      storedToken.userId !== userId ||
      storedToken.revokedAt !== null ||
      storedToken.expiresAt <= new Date()
    ) {
      return reply.code(401).send({
        error: {
          code: "UNAUTHORIZED",
          message: "The refresh token is no longer valid.",
        },
      });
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
      return reply.code(401).send({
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
          message: "This account cannot refresh its session.",
        },
      });
    }
    const accessToken = await createAccessToken(user.id);
    const newRefreshToken = await createRefreshToken(user.id);

    const newTokenHash = hashRefreshToken(newRefreshToken);
    const refreshPayload = decodeJwt(newRefreshToken);

    if (typeof refreshPayload.exp !== "number") {
      throw new Error("Generated refresh token is missing its expiration.");
    }
    const expiresAt = new Date(refreshPayload.exp * 1000);

    const rotated = await db.$transaction(async (tx) => {
      const now = new Date();
      const revoked = await tx.refreshToken.updateMany({
        where: {
          id: storedToken.id,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          revokedAt: now,
        },
      });
      if (revoked.count !== 1) {
        return false;
      }
      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: newTokenHash,
          expiresAt: expiresAt,
        },
      });
      return true;
    });
    if (!rotated) {
      return reply.code(401).send({
        error: {
          code: "UNAUTHORIZED",
          message: "The refresh token is no longer valid.",
        },
      });
    }
    reply.setCookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      sameSite: "lax",
      path: "/api/v1/auth",
      expires: expiresAt,
    });
    return reply.code(200).send({
      accessToken: accessToken,
    });
  });

  // ** /logout **

  app.post("/logout", async (request, reply) => {
    const token = request.cookies.refreshToken;

    if (token) {
      const tokenHash = hashRefreshToken(token);
      await db.refreshToken.updateMany({
        where: {
          tokenHash: tokenHash,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }
    reply.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      sameSite: "lax",
      path: "/api/v1/auth",
    });
    return reply.code(204).send();
  });
}
