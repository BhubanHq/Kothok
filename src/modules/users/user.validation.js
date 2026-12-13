import { z } from "zod";

const usernameSchema = z.object({
    username: z.string()
        .min(3, "Username must be at least 3 characters")
        .max(20, "Username cannot exceed 20 characters")
        .regex(
            /^[a-z0-9_]+$/,
            "Username can only contain lowercase letters, numbers, and underscores"
        )
});

const updateBioSchema = z.object({
    bio: z.string()
        .trim()
        .max(500, "Bio cannot exceed 500 characters")
});

const publicProfileSchema = z.object({
    username: z.string()
        .min(3, "Username must be at least 3 characters")
        .max(20, "Username cannot exceed 20 characters")
        .regex(
            /^[a-z0-9_]+$/,
            "Invalid username format"
        )
});

const getUserPostsSchema = z.object({
    username: z.string()
        .min(3)
        .max(20)
        .regex(/^[a-z0-9_]+$/),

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

export { usernameSchema, updateBioSchema, publicProfileSchema, getUserPostsSchema };
