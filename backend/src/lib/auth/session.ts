import { decodeJwt } from "jose";
import { db } from "../db.ts";
import {
    createAccessToken,
    createRefreshToken,
    hashRefreshToken,
} from "./tokens.ts";

export async function createLoginSession(userId: string) {
    const accessToken = await createAccessToken(userId);
    const refreshToken = await createRefreshToken(userId);

    const payload = decodeJwt(refreshToken);

    if (typeof payload.exp !== "number") {
        throw new Error(
            "Generated refresh token is missing its expiration."
        );
    }

    const expiresAt = new Date(payload.exp * 1000);

    await db.refreshToken.create({
        data: {
            userId: userId,
            tokenHash: hashRefreshToken(refreshToken),
            expiresAt: expiresAt,
        },
    });

    return {
        accessToken,
        refreshToken,
        expiresAt,
    };
}