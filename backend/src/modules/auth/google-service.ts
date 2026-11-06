import { db } from "../../lib/db.ts";
import { Role } from "../../generated/prisma/index.js";

export async function findUserByGoogleSub(googleSub: string) {
    return db.user.findUnique({
        where: {
            googleSub: googleSub,
        },
        select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            status: true,
        },
    });
}
export async function createGoogleUser(
    googleSub: string,
    email: string,
    fullName: string,role: typeof Role.customer | typeof Role.provider
) {
    const existingUser = await db.user.findUnique({
        where: {
            email: email,
        },
        select: {
            id: true,
        },
    });

    if (existingUser) {
        return null;
    }

    return db.user.create({
        data: {
            googleSub: googleSub,
            email: email,
            fullName: fullName.trim().slice(0, 70),
            role: role,
        },
        select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            status: true,
        },
    });
}