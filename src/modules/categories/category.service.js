
import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";

// Create a category
const createCategory = async ({ name }) => {
    const existing = await prisma.category.findUnique({
        where: { name }
    });

    if (existing) {
        throw new ApiError(409, "Category already exists");
    }

    const category = await prisma.category.create({
        data: { name }
    });

    return category;
};

// Get all categories
const getAllCategories = async () => {
    const categories = await prisma.category.findMany({
        orderBy: { name: "asc" }
    });

    return categories;
};

// Get a category by ID
const getCategoryById = async (categoryId) => {
    const category = await prisma.category.findUnique({
        where: { id: categoryId }
    });

    if (!category) {
        throw new ApiError(404, "Category not found");
    }

    return category;
};

// Update a category
const updateCategory = async ({ categoryId, name }) => {
    const category = await prisma.category.findUnique({
        where: { id: categoryId }
    });

    if (!category) {
        throw new ApiError(404, "Category not found");
    }

    const existing = await prisma.category.findUnique({
        where: { name }
    });

    if (existing && existing.id !== categoryId) {
        throw new ApiError(409, "Category name already exists");
    }

    const updatedCategory = await prisma.category.update({
        where: { id: categoryId },
        data: { name }
    });

    return updatedCategory;
};

// Delete a category
const deleteCategory = async (categoryId) => {
    const category = await prisma.category.findUnique({
        where: { id: categoryId }
    });

    if (!category) {
        throw new ApiError(404, "Category not found");
    }

    const posts = await prisma.post.count({
        where: { categoryId }
    });

    if (posts > 0) {
        throw new ApiError(
            409,
            "Cannot delete category because posts are using it"
        );
    }

    await prisma.category.delete({
        where: { id: categoryId }
    });

    return true;
};

export {
    createCategory,
    getAllCategories,
    getCategoryById,
    updateCategory,
    deleteCategory
};
