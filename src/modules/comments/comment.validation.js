
import { z } from "zod";

const createCommentSchema = z.object({
    content: z.string()
        .trim()
        .min(1, "Comment cannot be empty")
        .max(2000, "Comment cannot exceed 2000 characters")
});

const getCommentsSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
});

const commentIdSchema = z.object({
    id: z.coerce.number()
        .int("Comment ID must be an integer")
        .positive("Comment ID must be positive")
});

// Update comment validation
const updateCommentSchema = z.object({
    content: z.string()
        .trim()
        .min(1, "Comment cannot be empty")
        .max(2000, "Comment cannot exceed 2000 characters")
});

export {
    createCommentSchema,
    getCommentsSchema,
    commentIdSchema,
    updateCommentSchema
};
