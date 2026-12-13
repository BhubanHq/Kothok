import { z } from "zod";

const createPostSchema = z.object({
    title: z.string()
        .trim()
        .min(1, "Title is required")
        .max(255, "Title cannot exceed 255 characters"),

    content: z.string()
        .trim()
        .min(1, "Content is required"),

    categoryId: z.number()
        .int("Category ID must be an integer")
        .positive("Invalid category ID"),

    coverImage: z.string()
        .url("Cover image must be a valid URL")
        .max(500, "Cover image URL cannot exceed 500 characters")
        .optional()
});

const getPostsSchema = z.object({
    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(10),

    categoryId: z.coerce.number()
        .int()
        .positive()
        .optional(),

    search: z.string()
        .trim()
        .min(1, "Search cannot be empty")
        .optional(),

    sortBy: z.enum(["createdAt", "title"])
        .default("createdAt"),

    order: z.enum(["asc", "desc"])
        .default("desc")
});

const updatePostSchema = z.object({
    title: z.string()
        .trim()
        .min(1, "Title is required")
        .max(255, "Title cannot exceed 255 characters")
        .optional(),

    content: z.string()
        .trim()
        .min(1, "Content is required")
        .optional(),

    categoryId: z.number()
        .int("Category ID must be an integer")
        .positive("Invalid category ID")
        .optional(),

    coverImage: z.string()
        .url("Cover image must be a valid URL")
        .max(500, "Cover image URL cannot exceed 500 characters")
        .nullable()
        .optional()
}).refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided"
);

export { createPostSchema, getPostsSchema, updatePostSchema };