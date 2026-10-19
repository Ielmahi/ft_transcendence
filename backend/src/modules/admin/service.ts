import {db} from "../../lib/db.ts"
import type {Prisma} from "../../generated/prisma/index.js";
import type { ListUsersQuery } from "./schema.ts";
import { UserStatus } from "../../generated/prisma/index.js";

export async function listUsers(query:ListUsersQuery){
    const perPage=12;
    const skip=(query.page-1)*perPage;
    const where:Prisma.UserWhereInput={};

    if(query.q){
        where.OR=[
            {
                fullName:{
                    contains:query.q,
                    mode:"insensitive",
                },
            },
            {
                email:{
                    contains:query.q,
                    mode:"insensitive",
                },
            },
        ];
    }
    const [users, total] = await db.$transaction([
        db.user.findMany({
            where:where,
            skip:skip,
            take:perPage,
            orderBy:[
                {createdAt:"desc"},
                {id:"desc"},
            ],
            select:{
                id:true,
                fullName:true,
                email:true,
                role:true,
                status:true,
                createdAt:true,
            },
        }),
        db.user.count({
            where:where,
        }),
    ]);
    return {
        data:users,
        page:query.page,
        perPage:perPage,
        total:total,
    };
}

export async function banUser(userId:string){
    await db.$transaction([
        db.user.update({
            where:{
                id:userId,
            },
            data:{
                status:UserStatus.banned,
            },
            select:{
                id:true,
            },
        }),
        db.refreshToken.updateMany({
            where:{
                userId:userId,
                revokedAt:null,
            },
            data:{
                revokedAt:new Date(),
            },
        }),
    ]);
}

export async function unbanUser(userId:string){
    await db.user.update({
        where:{
            id:userId,
        },
        data:{
            status:UserStatus.active,
        },
        select:{
            id:true,
        },
    });
}