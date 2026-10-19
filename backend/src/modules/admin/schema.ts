import {z} from "zod";

export const listUsersQuerySchema=z.strictObject({
    q:z.string().trim().optional(),
    page:z.coerce.number().int().positive().default(1),
});

export type ListUsersQuery=z.infer<typeof listUsersQuerySchema>;

export const adminUserParamsSchema=z.strictObject({
    id:z.uuid(),
}); 