import type{FastifyRequest,FastifyReply} from "fastify";
import {Role} from "../../generated/prisma/index.js";
import { authenticatedUser } from "../../lib/auth/authenticate.ts";



export async function requireAdmin(request:FastifyRequest,reply:FastifyReply){
    
    const user=await authenticatedUser(request,reply);
    if(!user){
        return null;
    }
    if(user.role !== Role.admin){
        reply.code(403).send({
            error:{
                code:"NOT_ADMIN",
                message:"Administrator access is required.",
            },
        });
        return null;
    }
    return user;
}