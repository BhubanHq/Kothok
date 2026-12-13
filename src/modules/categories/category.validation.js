import { z } from "zod";

const createCategorySchema = z.object({
    name: z.string()
        .trim()
        .min(1, "Category name is required")
        .max(100, "Category name cannot exceed 100 characters")
});

const updateCategorySchema = z.object({
    name: z.string()
        .trim()
        .min(1, "Category name is required")
        .max(100, "Category name cannot exceed 100 characters")
}).refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided"
);

export { createCategorySchema, updateCategorySchema };