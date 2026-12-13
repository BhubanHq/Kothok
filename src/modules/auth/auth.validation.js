import { z } from "zod";

const registerSchema = z.object({
    username: z.string()
        .min(3, "Username must be at least 3 characters")
        .max(20, "Username cannot exceed 20 characters")
        .regex(
            /^[a-z0-9_]+$/,
            "Username can only contain lowercase letters, numbers, and underscores"
        ),

    password: z.string()
        .min(8, "Password must be at least 8 characters")
});

const loginSchema = z.object({
    username: z.string()
        .min(3, "Username must be at least 3 characters")
        .max(20, "Username cannot exceed 20 characters")
        .regex(
            /^[a-z0-9_]+$/,
            "Invalid username format"
        ),

    password: z.string()
        .min(1, "Password is required")
});

const changePasswordSchema = z.object({
    currentPassword: z.string()
        .min(1, "Current password is required"),

    newPassword: z.string()
        .min(8, "New password must be at least 8 characters")
});

export {
    registerSchema,
    loginSchema,
    changePasswordSchema,
};