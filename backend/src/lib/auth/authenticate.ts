import type{FastifyRequest,FastifyReply} from "fastify";
import {errors} from "jose";
import {z} from "zod";
import {UserStatus} from "../../generated/prisma/index.js";
import type {Role} from "../../generated/prisma/index.js";
import {db} from "../db.ts";
import {verifyAccessToken} from "./tokens.ts";
export interface AuthenticatedUser{id:string;role:Role}

export async function authenticatedUser(
    request:FastifyRequest,
    reply:FastifyReply,
):Promise<AuthenticatedUser | null>{
    const authorization=request.headers.authorization;
    let token:string|undefined;
    if(authorization){
        const match = /^Bearer +(\S+)$/i.exec(authorization);
        if(match){
            token=match[1];
        }
    }
    if(!token){
        reply.header("www-authenticate","Bearer").code(401).send({
            error:{
                code:"UNAUTHORIZED",
                message:"A Bearer access token is required.",
            },
        });
        return null;
    }
    let userId:string;
    try{
        userId=await verifyAccessToken(token);
    }catch(error){
        if(error instanceof errors.JOSEError){
            reply.header("WWW-Authenticate","Bearer").code(401).send({
                error:{
                    code:"UNAUTHORIZED",
                    message:"The access token is invalid or expired.",
                },
            });
            return null;
        }
        throw error;
    }
    const validUserId=z.uuid().safeParse(userId);
    if(!validUserId.success){
        reply.header("WWW-Authenticate","Bearer").code(401).send({
            error:{
                code:"UNAUTHORIZED",
                message:"The access token contains an invalid user ID.",
            },
        });
        return null;
    }
    const user=await db.user.findUnique({
        where:{
            id:validUserId.data,
        },
        select:{
            id:true,
            role:true,
            status:true,
        },
    });
    if(!user){
        reply.header("WWW-Authenticate","Bearer").code(401).send({
            error:{
                code:"UNAUTHORIZED",
                message:"The user account no longer exists.",
            },
        });
        return null;
    }
    if(user.status !== UserStatus.active){
        reply.code(403).send({
            error:{
                code:"ACCOUNT_DISABLED",
                message:"This account is disabled.",
            },
        });
        return null;
    }
    return {
        id:user.id,
        role:user.role,
    };
}