import { z } from "zod";

// Validate post ID from URL
const postIdSchema = z.object({
    id: z.coerce.number()
        .int("Post ID must be an integer")
        .positive("Post ID must be positive")
});

export { postIdSchema };
