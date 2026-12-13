import { z } from "zod";

const getUsersSchema = z.object({
    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(10)
});

const userIdSchema = z.object({
    id: z.coerce.number()
        .int("User ID must be an integer")
        .positive("User ID must be positive")
});

export {
    getUsersSchema,
    userIdSchema
};