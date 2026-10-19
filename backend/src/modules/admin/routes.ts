import type {FastifyPluginAsync} from "fastify";
import {requireAdmin} from "./auth.ts";
import {listUsersQuerySchema,adminUserParamsSchema} from "./schema.ts";
import {listUsers,banUser,unbanUser} from "./service.ts";
import {Prisma} from "../../generated/prisma/index.js";

export const adminRoutes:FastifyPluginAsync=async(app)=>{
    app.get("/users",async(request,reply)=>{
        const admin=await requireAdmin(request,reply);
        if(!admin){
            return ;
        }
        const result= listUsersQuerySchema.safeParse(request.query);
    if(!result.success){
        return reply.code(400).send({
            error:{
                code:"VALIDATION_FAILED",
                message:"Provide valid search text and a positive integer page.",
            },
        });
    }

    const users=await listUsers(result.data);
    return reply.code(200).send(users);
    });
    app.post("/users/:id/ban",async (request,reply)=>{
        const admin = await requireAdmin(request,reply);

        if(!admin){
            return;
        }
        const result = adminUserParamsSchema.safeParse(request.params);
        if(!result.success){
            return reply.code(400).send({
                error:{
                    code:"VALIDATION_FAILED",
                    message:"Provide a valid user ID",
                },
            });
        }
        const targetUserId=result.data.id;
        if(targetUserId === admin.id){
            return reply.code(409).send({
                error:{
                    code:"CANNOT_BAN_SELF",
                    message:"You cannot ban your own account.",
                },
            });
        }
        try{
            await banUser(targetUserId);
            return reply.code(204).send();
        }catch(error){
            if(error instanceof Prisma.PrismaClientKnownRequestError && error.code ==="P2025"){
                return reply.code(404).send({
                    error:{
                        code:"NOT_FOUND",
                        message:"User not found.",
                    },
                });
            }
            throw error;
        }
    });
    app.post("/users/:id/unban",async(request,reply)=>{
        const admin=await requireAdmin(request,reply);
        if(!admin){
            return;
        }
        const result=adminUserParamsSchema.safeParse(request.params);
        if(!result.success){
            return reply.code(400).send({
                error:{
                    code:"VALIDATION_FAILED",
                    message:"Provide a valid user ID.",
                },
            });
        }
        try{
            await unbanUser(result.data.id);
            return reply.code(204).send();
        }catch(error){
            if(error instanceof Prisma.PrismaClientKnownRequestError && 
                error.code ==="P2025"
            ){
                return reply.code(404).send({
                    error:{
                        code:"NOT_FOUND",
                        message:"User not found.",
                    },
                });
            }
            throw error;
        }
    })
};