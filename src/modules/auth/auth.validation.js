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

export { registerSchema };